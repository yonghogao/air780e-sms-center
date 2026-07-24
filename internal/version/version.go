package version

// Version 服务端版本号（通过 -ldflags 注入）
var Version = "1.0.1"

// GetVersion 获取服务端版本号
func GetVersion() string {
	if Version == "" {
		return "1.0.1"
	}
	return Version
}
