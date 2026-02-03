export const queryKeys = {
  // Reports
  reports: ['reports'] as const,
  reportList: (userId: string) => [...queryKeys.reports, 'list', userId] as const,
  report: (reportId: string) => [...queryKeys.reports, 'detail', reportId] as const,

  // Patient Profiles
  patients: ['profiles'] as const,
  profiles: () => [...queryKeys.patients, 'all'] as const,
  patient: (profileId: string) => [...queryKeys.patients, profileId] as const,
  profileAliases: (profileId: string) => [...queryKeys.patients, profileId, 'aliases'] as const,

  // Test Results
  testResults: ['test_results'] as const,
  reportTests: (reportId: string) => [...queryKeys.testResults, 'report', reportId] as const,
  testHistory: (profileId: string) => [...queryKeys.testResults, 'history', profileId] as const,
  testTrend: (profileId: string, groupingKey: string) =>
    [...queryKeys.testResults, 'trend', profileId, groupingKey] as const,

  // Dashboard
  dashboard: (userId: string) => ['dashboard', userId] as const,

  // Uploaded Files
  uploadedFiles: ['uploaded_files'] as const,
  reportFile: (reportId: string) => [...queryKeys.uploadedFiles, 'report', reportId] as const,
};
