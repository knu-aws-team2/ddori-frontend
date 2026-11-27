// 화면 경로. 경로 보호와 화면 이동이 같은 값을 쓰도록 한 곳에 둔다.
// 경로 표는 README 의 "화면 경로" 절에 있다.
export const paths = {
  guardianLogin: '/login',
  childLogin: '/login?role=child',
  signup: '/signup',
  signupDone: '/signup/done',
  guardianHome: '/guardian',
  guardianSettings: '/guardian/settings',
  childHome: '/child',
  childSettings: '/child/settings',
  adminLogin: '/admin/login',
  adminHome: '/admin',
  adminMockAlerts: '/admin/mock-alerts',
} as const
