-- =================================================================================
-- PROJECT: Air780E SMS Center
-- DEVICE:  Air780EPM / Air780Exx (双卡单待)
-- VERSION: 1.0.1
-- 协议说明：
--   上行（MCU -> 模块）：CMD_START:{json}:CMD_END
--   下行（模块 -> MCU）：SMS_START:{json}:SMS_END
-- =================================================================================

PROJECT = "air780e_sms_center"
VERSION = "1.0.1"

sys = require("sys")

-- =================================================================================
-- 常量与运行状态
-- =================================================================================

-- 接单片机物理引脚通常使用 uart.UART_1；USB 调试使用 uart.VUART_0。
local UART_ID = uart.VUART_0
local UART_BAUD = 115200
local CMD_START = "CMD_START:"
local CMD_END = ":CMD_END"
local SMS_START = "SMS_START:"
local SMS_END = ":SMS_END\r\n"
local UART_BUFFER_LIMIT = 4096
local MESSAGE_BUFFER_LIMIT = 50
local MESSAGE_EVENT = "NEW_MSG_IN_BUFFER"

local state = {
    msg_buffer = {},
    uart_recv_buffer = "",
    call_ring_count = 0,
    switching_sim = false,
    active_phone_number = "",
    phone_number_sim_id = -1
}

log.info("main", PROJECT, VERSION)

-- 禁用自动数据连接。
mobile.setAuto(0)

if wdt then
    wdt.init(9000)
    sys.timerLoopStart(wdt.feed, 3000)
end

uart.setup(UART_ID, UART_BAUD, 8, 1)
log.info("System", "UART 初始化成功")

-- =================================================================================
-- 移动网络工具
-- =================================================================================

local function current_sim_id()
    local id = mobile.simid()
    if id == nil or id < 0 then
        return 0
    end
    return id
end

local function get_mobile_info()
    local info = {}
    local net_stat = mobile.status()
    local iccid = mobile.iccid()
    local csq = mobile.csq() or 0

    info.sim_id = current_sim_id()
    info.sim_ready = iccid ~= nil and iccid ~= "" and iccid ~= "unknown"
    info.iccid = iccid or "unknown"
    info.imsi = mobile.imsi() or "unknown"
    -- 手机号只绑定触发 GET_NUMBER 时的卡槽，防止切卡后沿用旧号码。
    info.number = state.phone_number_sim_id == info.sim_id and state.active_phone_number or ""

    info.csq = csq
    info.rssi = mobile.rssi() or -113
    info.rsrp = mobile.rsrp() or -140
    info.rsrq = mobile.rsrq() or -20
    if csq == 0 or csq == 99 then
        info.signal_level = 0
        info.signal_desc = "无信号"
    else
        info.signal_level = csq
        info.signal_desc = csq >= 20 and "强" or (csq >= 10 and "中" or "弱")
    end

    info.is_registered = net_stat == 1 or net_stat == 5
    info.is_roaming = net_stat == 5
    info.uptime = mcu.ticks2()
    info.flymode = mobile.flymode()
    return info
end

-- =================================================================================
-- UART 协议
-- =================================================================================

local function send_to_uart(data)
    local ok, json_str = pcall(json.encode, data)
    if ok and json_str then
        uart.write(UART_ID, SMS_START .. json_str .. SMS_END)
        return true
    end

    log.error("UART", "JSON Encode Failed", json_str)
    return false
end

local function send_unknown_command()
    send_to_uart({type = "error", msg = "unknown command"})
end

-- =================================================================================
-- 命令处理
-- =================================================================================

local function handle_send_sms(cmd)
    if not cmd.to or not cmd.content then
        send_unknown_command()
        return
    end

    local request_id = cmd.request_id or os.time()
    local to = cmd.to
    local content = cmd.content
    local sim_id = current_sim_id()
    sys.taskInit(function()
        log.info("CMD", "发送短信 ->", to, "sim=", sim_id)
        local result = sms.sendLong(to, content).wait()
        send_to_uart({
            type = "sms_send_result",
            success = result == true,
            request_id = request_id,
            to = to,
            sim_id = sim_id,
            timestamp = os.time()
        })
    end)
end

local function handle_get_status()
    send_to_uart({
        type = "status_response",
        timestamp = os.time(),
        mem_kb = math.floor(collectgarbage("count")),
        cellular_enabled = cellular_enabled,
        version = VERSION,
        mobile = get_mobile_info()
    })
end

local function handle_set_flymode(cmd)
    if cmd.enabled == nil then
        send_unknown_command()
        return
    end

    -- Lua 中 0 也是真值，因此显式兼容 true/false、1/0 和字符串形式。
    local enabled = cmd.enabled == true or cmd.enabled == 1 or
                    cmd.enabled == "true" or cmd.enabled == "1"
    local sim_id = current_sim_id()
    mobile.flymode(sim_id, enabled)
    if not enabled then
        mobile.setAuto(0)
    end

    send_to_uart({
        type = "cmd_response",
        action = "set_flymode",
        result = "ok",
        sim_id = sim_id
    })
end

local function handle_switch_sim(cmd)
    if cmd.sim_id == nil then
        send_unknown_command()
        return
    end

    local target = tonumber(cmd.sim_id)
    if target ~= 0 and target ~= 1 then
        send_to_uart({type = "error", msg = "sim_id must be 0 or 1"})
        return
    end
    if state.switching_sim then
        send_to_uart({type = "error", msg = "sim switch in progress"})
        return
    end

    -- 在创建异步任务前占用切卡锁，避免连续命令同时通过检查。
    state.switching_sim = true
    sys.taskInit(function()
        log.info("CMD", "切换 SIM 卡槽 ->", target)
        state.active_phone_number = ""
        state.phone_number_sim_id = -1

        -- 切卡前退出飞行模式，避免底层切卡流程与当前状态冲突。
        mobile.flymode(0, false)
        mobile.flymode(1, false)
        mobile.setAuto(0)
        sys.wait(500)

        local result = mobile.simid(target)
        log.info("CMD", "mobile.simid 返回", result)
        sys.wait(3000)
        mobile.setAuto(0)

        local info = get_mobile_info()
        send_to_uart({
            type = "cmd_response",
            action = "switch_sim",
            result = "ok",
            sim_id = info.sim_id,
            mobile = info
        })
        state.switching_sim = false
    end)
end

local function handle_reset_stack()
    log.info("CMD", "重启协议栈")
    mobile.reset()
    mobile.setAuto(0)
    send_to_uart({type = "cmd_response", action = "reset_stack", result = "ok"})
end

local function handle_reboot_mcu()
    log.info("CMD", "重启模块")
    send_to_uart({type = "cmd_response", action = "reboot_mcu", result = "ok"})
    sys.wait(100)
    pm.reboot()
end

local command_handlers = {
    send_sms = handle_send_sms,
    get_status = handle_get_status,
    set_flymode = handle_set_flymode,
    switch_sim = handle_switch_sim,
    reset_stack = handle_reset_stack,
    reboot_mcu = handle_reboot_mcu
}

local function process_uart_command(cmd)
    if not cmd.action then
        send_to_uart({type = "error", msg = "missing action"})
        return
    end

    local handler = command_handlers[cmd.action]
    if not handler then
        send_unknown_command()
        return
    end
    handler(cmd)
end

-- =================================================================================
-- 事件处理
-- =================================================================================

local function on_sms_received(phone, content)
    log.info("Event", "收到短信:", phone)
    table.insert(state.msg_buffer, {
        type = "incoming_sms",
        timestamp = os.time(),
        from = phone,
        content = content,
        sim_id = current_sim_id()
    })
    if #state.msg_buffer > MESSAGE_BUFFER_LIMIT then
        table.remove(state.msg_buffer, 1)
    end
    sys.publish(MESSAGE_EVENT)
end

local function on_sim_event(status)
    if status == "GET_NUMBER" then
        state.active_phone_number = mobile.number(0) or ""
        state.phone_number_sim_id = current_sim_id()
        log.info("SIM", "读取当前卡槽手机号",
                 state.phone_number_sim_id, state.active_phone_number)
    end
    send_to_uart({
        type = "sim_event",
        status = status,
        sim_id = current_sim_id()
    })
end

local function on_incoming_call()
    if state.call_ring_count == 0 then
        log.info("Call", "检测到来电")
        local phone_num = cc.lastNum()
        log.info("Call", "来电号码:", phone_num or "unknown")
        send_to_uart({
            type = "incoming_call",
            timestamp = os.time(),
            from = phone_num or "unknown",
            sim_id = current_sim_id()
        })
    end
    state.call_ring_count = state.call_ring_count + 1
end

local function on_call_disconnected()
    log.info("Call", "通话结束")
    state.call_ring_count = 0
    send_to_uart({
        type = "call_disconnected",
        timestamp = os.time()
    })
end

local call_event_handlers = {
    READY = function()
        log.info("Call", "通话准备完成")
    end,
    INCOMINGCALL = on_incoming_call,
    DISCONNECTED = on_call_disconnected
}

local function on_call_event(call_state)
    local handler = call_event_handlers[call_state]
    if handler then
        handler()
    end
end

sys.subscribe("SMS_INC", on_sms_received)
sys.subscribe("SIM_IND", on_sim_event)
sys.subscribe("CC_IND", on_call_event)

-- =================================================================================
-- UART 接收与缓冲解析
-- =================================================================================

local function parse_uart_buffer()
    while true do
        local start_pos = state.uart_recv_buffer:find(CMD_START, 1, true)
        if not start_pos then
            break
        end

        local json_start = start_pos + #CMD_START
        local end_pos = state.uart_recv_buffer:find(CMD_END, json_start, true)
        if not end_pos then
            break
        end

        local json_str = state.uart_recv_buffer:sub(json_start, end_pos - 1)
        state.uart_recv_buffer = state.uart_recv_buffer:sub(end_pos + #CMD_END)
        if #json_str > 0 then
            local success, cmd = pcall(json.decode, json_str)
            if success and type(cmd) == "table" then
                process_uart_command(cmd)
            else
                log.warn("UART", "JSON解析失败:", json_str:sub(1, 50))
                send_to_uart({type = "error", msg = "Invalid JSON"})
            end
        end
    end
end

local function on_uart_receive(id, len)
    local chunk = uart.read(id, len)
    if not chunk then
        return
    end

    state.uart_recv_buffer = state.uart_recv_buffer .. chunk
    parse_uart_buffer()
    if #state.uart_recv_buffer > UART_BUFFER_LIMIT then
        log.error("UART", "Buffer Overflow - 清空缓冲区")
        state.uart_recv_buffer = ""
        send_to_uart({type = "error", msg = "Buffer overflow, cleared"})
    end
end

uart.on(UART_ID, "receive", on_uart_receive)

-- =================================================================================
-- 后台任务
-- =================================================================================

local function message_queue_task()
    while true do
        if #state.msg_buffer == 0 then
            sys.waitUntil(MESSAGE_EVENT)
        end
        while #state.msg_buffer > 0 do
            local msg = table.remove(state.msg_buffer, 1)
            if msg then
                send_to_uart(msg)
                sys.wait(50)
            end
        end
        if collectgarbage("count") > 1024 then
            collectgarbage("collect")
        end
    end
end

local function heartbeat_task()
    sys.wait(5000)
    send_to_uart({
        type = "system_ready",
        project = PROJECT,
        version = VERSION,
        data_disabled = true
    })
    while true do
        sys.wait(60000)
        local info = get_mobile_info()
        send_to_uart({
            type = "heartbeat",
            rssi = info.rssi,
            signal_level = info.signal_level,
            signal_desc = info.signal_desc,
            net_reg = info.is_registered,
            flymode = info.flymode,
            sim_ready = info.sim_ready,
            sim_id = info.sim_id,
            mem = math.floor(collectgarbage("count"))
        })
    end
end

sys.taskInit(message_queue_task)
sys.taskInit(heartbeat_task)
sys.run()
