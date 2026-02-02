export const queryKeys = {
  // Reports
  reports: ['reports'] as const,
  reportList: (userId: string) => [...queryKeys.reports, 'list', userId] as const,
  report: (reportId: string) => [...queryKeys.reports, 'detail', reportId] as const,
  
  // Patients
  patients: ['patients'] as const,
  patient: (patientId: string) => [...queryKeys.patients, patientId] as const,
  userPatients: (userId: string) => [...queryKeys.patients, 'user', userId] as const,
  
  // Test Results
  testResults: ['test_results'] as const,
  reportTests: (reportId: string) => [...queryKeys.testResults, 'report', reportId] as const,
  
  // Uploaded Files
  uploadedFiles: ['uploaded_files'] as const,
  reportFile: (reportId: string) => [...queryKeys.uploadedFiles, 'report', reportId] as const,
  
  // Extra Info
  extraInfo: (patientId: string) => ['extra_info', patientId] as const,
};
