import {lazy, Suspense} from 'react';
import {BrowserRouter, Route, Routes} from 'react-router-dom';
import {QueryProvider} from './providers/QueryProvider';
import {ProtectedRoute} from './components/ProtectedRoute';
import {LoadingState} from '@/components/common';
import {Toaster} from '@/components/ui/sonner';

const Layout = lazy(() => import('./components/Layout'));
const Login = lazy(() => import('./pages/Login'));
const OIDCCallback = lazy(() => import('./pages/OIDCCallback'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Messages = lazy(() => import('./pages/Messages'));
const SerialControl = lazy(() => import('./pages/SerialControl'));
const NotificationChannels = lazy(() => import('./pages/NotificationChannels'));
const ScheduledTasksConfig = lazy(() => import('./pages/ScheduledTasksConfig'));
const NotFound = lazy(() => import('./components/common/NotFound'));

function App() {
    return (
        <QueryProvider>
            <BrowserRouter>
                <Suspense fallback={<LoadingState fullScreen label="正在加载控制台"/>}>
                    <Routes>
                        <Route path="/login" element={<Login/>}/>
                        <Route path="/oidc/callback" element={<OIDCCallback/>}/>

                        <Route
                            path="/"
                            element={
                                <ProtectedRoute>
                                    <Layout/>
                                </ProtectedRoute>
                            }
                        >
                            <Route index element={<Dashboard/>}/>
                            <Route path="messages" element={<Messages/>}/>
                            <Route path="serial" element={<SerialControl/>}/>
                            <Route path="notifications" element={<NotificationChannels/>}/>
                            <Route path="scheduled-tasks" element={<ScheduledTasksConfig/>}/>
                            <Route path="*" element={<NotFound/>}/>
                        </Route>
                    </Routes>
                </Suspense>
            </BrowserRouter>
            <Toaster/>
        </QueryProvider>
    );
}

export default App;
