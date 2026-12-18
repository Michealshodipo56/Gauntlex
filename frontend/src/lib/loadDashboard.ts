let loading: ReturnType<typeof importDashboard> | undefined;
const importDashboard = () => import("../pages/Dashboard");
export function preloadDashboard() {
  loading ??= importDashboard().catch(error => { loading = undefined; throw error; });
  return loading;
}
