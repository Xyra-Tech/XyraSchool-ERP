import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Box, ToggleButton, ToggleButtonGroup } from '@mui/material';
import { TranslateOutlined as TranslateIcon } from '@mui/icons-material';

export type Language = 'en' | 'ta';

export const LANGUAGE_STORAGE_KEY = 'xyratech.language';

export const LANGUAGE_OPTIONS: Array<{ value: Language; label: string }> = [
  { value: 'en', label: 'English' },
  { value: 'ta', label: 'தமிழ்' },
];

const warnedMissingKeys = new Set<string>();

/**
 * Tamil terminology dictionary covering Super Admin, School Management,
 * Parent & Student portals, and shared UI primitives. Untranslated keys
 * safely fall back to English (with a dev console warning once per key).
 */
export const TA: Record<string, string> = {
  // ---- Core Terminology ----
  'Dashboard': 'முகப்புப் பலகை',
  'Students': 'மாணவர்கள்',
  'Teachers': 'ஆசிரியர்கள்',
  'Parents': 'பெற்றோர்',
  'Attendance': 'வருகைப் பதிவு',
  'Timetable': 'கால அட்டவணை',
  'Examinations': 'தேர்வுகள்',
  'Results': 'தேர்வு முடிவுகள்',
  'Homework': 'வீட்டுப்பாடம்',
  'Fees': 'கட்டணம்',
  'Payments': 'பணம் செலுத்துதல்',
  'Staff Management': 'பணியாளர் மேலாண்மை',
  'Admissions': 'மாணவர் சேர்க்கை',
  'Leave Request': 'விடுப்பு கோரிக்கை',
  'Notifications': 'அறிவிப்புகள்',
  'Reports': 'அறிக்கைகள்',
  'Settings': 'அமைப்புகள்',
  'Approvals': 'ஒப்புதல்கள்',
  'Finance': 'நிதி',
  'Library': 'நூலகம்',
  'Transport': 'போக்குவரத்து',
  'School': 'பள்ளி',
  'Overview': 'மேலோட்டம்',
  'Analytics': 'பகுப்பாய்வு',

  // ---- Common Actions & Controls ----
  'Password': 'கடவுச்சொல்',
  'Role': 'பங்கு',
  'Roles': 'பங்குகள்',
  'Remember me': 'என்னை நினைவில் வை',
  'Forgot password?': 'கடவுச்சொல் மறந்ததா?',
  'Cancel': 'ரத்து',
  'Done': 'முடிந்தது',
  'Close': 'மூடு',
  'Save': 'சேமி',
  'Save changes': 'மாற்றங்களைச் சேமி',
  'Submit': 'சமர்ப்பி',
  'Add': 'சேர்',
  'Edit': 'திருத்து',
  'Delete': 'நீக்கு',
  'Remove': 'அகற்று',
  'Search': 'தேடு',
  'Filter': 'வடிகட்டி',
  'Reset': 'மீட்டமை',
  'Retry': 'மீண்டும் முயற்சி',
  'Print': 'அச்சிடு',
  'Download': 'பதிவிறக்கு',
  'Upload': 'பதிவேற்று',
  'View': 'பார்வையிடு',
  'Confirm': 'உறுதிப்படுத்து',
  'Approve': 'ஒப்புதல் அளி',
  'Reject': 'நிராகரி',
  'Return': 'திருப்பி அனுப்பு',
  'Back': 'பின்செல்',
  'Next': 'அடுத்து',
  'Skip': 'தவிர்',
  'Status': 'நிலை',
  'Action': 'நடவடிக்கை',
  'Actions': 'நடவடிக்கைகள்',
  'Reason': 'காரணம்',
  'Date': 'தேதி',
  'Time': 'நேரம்',
  'Amount': 'தொகை',
  'Total': 'மொத்தம்',
  'All': 'அனைத்தும்',
  'Enabled': 'இயக்கப்பட்டது',
  'Disabled': 'நிறுத்தப்பட்டது',
  'Active': 'செயல்பாட்டில்',
  'Pending': 'நிலுவையில்',
  'Approved': 'ஒப்புதல் அளிக்கப்பட்டது',
  'Rejected': 'நிராகரிக்கப்பட்டது',
  'Suspended': 'இடைநிறுத்தப்பட்டது',
  'Archived': 'ஆவணப்படுத்தப்பட்டது',
  'Trial': 'சோதனைக் காலம்',
  'Expired': 'காலாவதியானது',
  'Cancelled': 'ரத்து செய்யப்பட்டது',
  'Overdue': 'காலதாமதம்',
  'Paid': 'செலுத்தப்பட்டது',
  'Pass': 'தேர்ச்சி',
  'Fail': 'தோல்வி',
  'Present': 'வருகை',
  'Absent': 'விடுப்பு',
  'Leave': 'விடுமுறை',
  'Submitted': 'சமர்ப்பிக்கப்பட்டது',
  'My Profile': 'எனது சுயவிவரம்',
  'Sign Out': 'வெளியேறு',
  'Announcements': 'பள்ளி அறிவிப்புகள்',
  'Communication': 'தொடர்பு',
  'Help & Support': 'உதவி & ஆதரவு',
  'Access Restricted': 'அணுகல் கட்டுப்படுத்தப்பட்டது',
  'Student': 'மாணவர்',
  'Parent': 'பெற்றோர்',
  'Guardian': 'பாதுகாவலர்',
  'Father': 'தந்தை',
  'Mother': 'தாய்',
  'Male': 'ஆண்',
  'Female': 'பெண்',
  'Other': 'மற்றவை',

  // ---- Staff Login & Auth ----
  'School Staff & Academic Operations': 'பள்ளி பணியாளர் & கல்வி செயல்பாடுகள்',
  'Role-Enforced Faculty & Principal Gateway': 'பங்கு அடிப்படையிலான ஆசிரியர் & முதல்வர் நுழைவு',
  'Unified Workspace for School Leadership & Teachers': 'பள்ளி தலைமை & ஆசிரியர்களுக்கான ஒருங்கிணைந்த பணியிடம்',
  'Manage assigned classrooms, daily student attendance, assignments and evaluations, examination marks entry, and parent communication from a single central academic system.':
    'ஒதுக்கப்பட்ட வகுப்புகள், தினசரி மாணவர் வருகைப் பதிவு, பாடப்பணிகள் மற்றும் மதிப்பீடுகள், தேர்வு மதிப்பெண் பதிவு மற்றும் பெற்றோர் தொடர்பு ஆகியவற்றை ஒரே மையக் கல்வி அமைப்பில் இருந்து நிர்வகிக்கவும்.',
  'Leadership': 'தலைமை',
  'Principal approvals & school-wide oversight': 'முதல்வர் ஒப்புதல்கள் & பள்ளி முழுவதற்குமான மேற்பார்வை',
  'Class & Subject Teachers': 'வகுப்பு & பாட ஆசிரியர்கள்',
  'Rosters, attendance, homework & marks': 'பெயர்ப்பட்டியல், வருகைப் பதிவு, வீட்டுப்பாடம் & மதிப்பெண்கள்',
  'HoD & Assistant Faculty': 'துறைத் தலைவர் & உதவி ஆசிரியர்கள்',
  'Role-scoped department & classroom tools': 'பங்கு சார்ந்த துறை & வகுப்பறை கருவிகள்',
  'Academic Year 2026–2027 • Powered by XyraTech School ERP':
    'கல்வி ஆண்டு 2026–2027 • Powered by XyraTech School ERP',
  'School Staff Sign In': 'பள்ளி பணியாளர் உள்நுழைவு',
  'Principals & Teachers sign in with one shared portal': 'முதல்வர்கள் & ஆசிரியர்கள் ஒரே பொதுவான தளத்தில் உள்நுழையுங்கள்',
  'Your workspace dashboard and classroom permissions are resolved automatically upon authentication.':
    'உள்நுழைந்தவுடன் உங்கள் பணியிட முகப்புப் பலகை மற்றும் வகுப்பறை அனுமதிகள் தானாகவே அமைக்கப்படும்.',
  'Username, Email, Mobile, or Employee ID': 'பயனர்பெயர், மின்னஞ்சல், மொபைல் அல்லது பணியாளர் எண்',
  'Staff Email, Username, Mobile, or Employee ID': 'பணியாளர் மின்னஞ்சல், பயனர்பெயர், மொபைல் அல்லது பணியாளர் எண்',
  'Select your role': 'உங்கள் பங்கைத் தேர்ந்தெடுக்கவும்',
  'Sign In to Staff Portal': 'பணியாளர் தளத்தில் உள்நுழைக',
  'Illustrative Demo Staff Accounts': 'மாதிரி பணியாளர் கணக்குகள்',
  'IT & Administration Support': 'IT & நிர்வாக உதவி',
  'Parent or Student?': 'பெற்றோரா அல்லது மாணவரா?',
  'Open Parent & Student Portal': 'பெற்றோர் & மாணவர் தளத்தைத் திற',
  'Code sent to': 'குறியீடு அனுப்பப்பட்டது:',
  'Principal': 'முதல்வர்',
  'Head of Department (HoD)': 'துறைத் தலைவர் (HoD)',
  'Teacher': 'ஆசிரியர்',
  'Assistant Teacher': 'உதவி ஆசிரியர்',
  'Administrative Staff': 'நிர்வாகப் பணியாளர்',
  'Other Staff': 'இதர பணியாளர்',
  'Management / Correspondent': 'நிர்வாகம் / செயலாளர்',
  'Head of Department (HOD)': 'துறைத் தலைவர் (HOD)',
  'HR & Payroll Admin': 'மனிதவளம் & சம்பள நிர்வாகி',
  'Finance (Disbursement)': 'நிதி (வழங்கல்)',
  'Other Staff: Librarian': 'இதர பணியாளர்: நூலகர்',
  'Other Staff: Driver': 'இதர பணியாளர்: ஓட்டுநர்',
  'Other Staff: School Nurse': 'இதர பணியாளர்: பள்ளி செவிலியர்',
  'Other Staff: Security': 'இதர பணியாளர்: பாதுகாப்பு',
  'Reset Staff Password': 'பணியாளர் கடவுச்சொல்லை மீட்டமை',
  'Identify': 'அடையாளம்',
  'Verify OTP': 'OTP சரிபார்ப்பு',
  'New Password': 'புதிய கடவுச்சொல்',
  '6-Digit Verification Code': '6 இலக்க சரிபார்ப்புக் குறியீடு',
  'New Password (min 8 characters)': 'புதிய கடவுச்சொல் (குறைந்தது 8 எழுத்துகள்)',
  'Confirm New Password': 'புதிய கடவுச்சொல்லை உறுதிப்படுத்து',
  'Send Code': 'குறியீட்டை அனுப்பு',
  'Verify Code': 'குறியீட்டைச் சரிபார்',
  'Save New Password': 'புதிய கடவுச்சொல்லைச் சேமி',
  'Enter your registered username, email, mobile number, or Employee ID.':
    'உங்கள் பதிவு செய்யப்பட்ட பயனர்பெயர், மின்னஞ்சல், மொபைல் எண் அல்லது பணியாளர் எண்ணை உள்ளிடவும்.',
  'Enter your password.': 'உங்கள் கடவுச்சொல்லை உள்ளிடவும்.',
  'Select your login role.': 'உங்கள் உள்நுழைவு பங்கைத் தேர்ந்தெடுக்கவும்.',
  'Sign in failed. Please verify your staff credentials.': 'உள்நுழைவு தோல்வியடைந்தது. உங்கள் பணியாளர் சான்றுகளைச் சரிபார்க்கவும்.',
  'Enter your registered staff identifier.': 'உங்கள் பதிவு செய்யப்பட்ட பணியாளர் அடையாளத்தை உள்ளிடவும்.',
  'Unable to locate account.': 'கணக்கைக் கண்டறிய முடியவில்லை.',
  'Enter the 6-digit verification code.': '6 இலக்க சரிபார்ப்புக் குறியீட்டை உள்ளிடவும்.',
  'Verification failed.': 'சரிபார்ப்பு தோல்வியடைந்தது.',
  'New password must be at least 8 characters.': 'புதிய கடவுச்சொல் குறைந்தது 8 எழுத்துகள் இருக்க வேண்டும்.',
  'Passwords do not match.': 'கடவுச்சொற்கள் பொருந்தவில்லை.',
  'Password updated cleanly. You can now sign in with your new password.':
    'கடவுச்சொல் வெற்றிகரமாக புதுப்பிக்கப்பட்டது. இப்போது புதிய கடவுச்சொல்லுடன் உள்நுழையலாம்.',
  'Password reset failed.': 'கடவுச்சொல் மீட்டமைப்பு தோல்வியடைந்தது.',

  // ---- Portal Login & Public Self-Registration ----
  'Connected Family & Student Portal': 'இணைக்கப்பட்ட குடும்பம் & மாணவர் தளம்',
  'Academic Year 2026–2027': 'கல்வி ஆண்டு 2026–2027',
  'One unified portal for families and students.': 'குடும்பங்கள் மற்றும் மாணவர்களுக்கான ஒரே ஒருங்கிணைந்த தளம்.',
  'Track daily attendance, timetables, homework assignments, learning resources, examination report cards, school notices, and fee receipts from a single secure workspace.':
    'தினசரி வருகைப் பதிவு, கால அட்டவணை, வீட்டுப்பாடம், கற்றல் வளங்கள், தேர்வு மதிப்பெண் பட்டியல், பள்ளி அறிவிப்புகள் மற்றும் கட்டண ரசீதுகளை ஒரே பாதுகாப்பான பணியிடத்தில் பாருங்கள்.',
  'Role-based access control automatically routes parents and students after sign-in.':
    'பங்கு அடிப்படையிலான அணுகல் கட்டுப்பாடு, உள்நுழைந்த பிறகு பெற்றோர் மற்றும் மாணவர்களை தானாகவே சரியான இடத்திற்கு அழைத்துச் செல்லும்.',
  'School Parent & Student Portal': 'பள்ளி பெற்றோர் & மாணவர் தளம்',
  'Unified Parent & Student Workspace': 'ஒருங்கிணைந்த பெற்றோர் & மாணவர் பணியிடம்',
  'School Code': 'பள்ளி குறியீடு',
  'Portal Sign In': 'தள உள்நுழைவு',
  'Sign in with your registered mobile number, email address, or username.':
    'பதிவு செய்யப்பட்ட மொபைல் எண், மின்னஞ்சல் முகவரி அல்லது பயனர்பெயர் மூலம் உள்நுழையவும்.',
  'Email, Mobile Number, or Username': 'மின்னஞ்சல், மொபைல் எண் அல்லது பயனர்பெயர்',
  'Sign In to Portal': 'தளத்தில் உள்நுழைக',
  'DEVELOPMENT DEMO CREDENTIALS (CLICK TO FILL)': 'வளர்ச்சி மாதிரி சான்றுகள் (நிரப்ப கிளிக் செய்யவும்)',
  'Need access help? Contact School Helpdesk:': 'அணுகல் உதவி தேவையா? பள்ளி உதவி மையத்தைத் தொடர்பு கொள்ளவும்:',
  'Account Verification & Password Reset': 'கணக்கு சரிபார்ப்பு & கடவுச்சொல் மீட்டமைப்பு',
  'Verify': 'சரிபார்',
  'Enter your registered email, mobile number, or student username to receive a 6-digit verification code.':
    '6 இலக்க சரிபார்ப்புக் குறியீட்டைப் பெற உங்கள் பதிவு செய்யப்பட்ட மின்னஞ்சல், மொபைல் எண் அல்லது மாணவர் பயனர்பெயரை உள்ளிடவும்.',
  'Email, Mobile, or Username': 'மின்னஞ்சல், மொபைல் அல்லது பயனர்பெயர்',
  'Enter the 6-digit verification code sent to': 'அனுப்பப்பட்ட 6 இலக்க சரிபார்ப்புக் குறியீட்டை உள்ளிடவும்',
  'Development verification code:': 'வளர்ச்சி சரிபார்ப்புக் குறியீடு:',
  'New Password (min 8 chars)': 'புதிய கடவுச்சொல் (குறைந்தது 8 எழுத்துகள்)',
  'Back to Sign In': 'உள்நுழைவுக்குத் திரும்பு',
  'Send Verification Code': 'சரிபார்ப்புக் குறியீட்டை அனுப்பு',
  'Update Password': 'கடவுச்சொல்லைப் புதுப்பி',
  'Hide password': 'கடவுச்சொல்லை மறை',
  'Show password': 'கடவுச்சொல்லைக் காட்டு',
  'Please enter your registered email address, mobile number, or username.':
    'உங்கள் பதிவு செய்யப்பட்ட மின்னஞ்சல் முகவரி, மொபைல் எண் அல்லது பயனர்பெயரை உள்ளிடவும்.',
  'Please enter your password.': 'உங்கள் கடவுச்சொல்லை உள்ளிடவும்.',
  'Sign in failed. Please check your credentials.': 'உள்நுழைவு தோல்வியடைந்தது. உங்கள் சான்றுகளைச் சரிபார்க்கவும்.',
  'Enter your registered email, mobile number, or username.':
    'உங்கள் பதிவு செய்யப்பட்ட மின்னஞ்சல், மொபைல் எண் அல்லது பயனர்பெயரை உள்ளிடவும்.',
  'Unable to verify account.': 'கணக்கைச் சரிபார்க்க முடியவில்லை.',
  'Please enter the 6-digit verification code.': '6 இலக்க சரிபார்ப்புக் குறியீட்டை உள்ளிடவும்.',
  'New password must be at least 8 characters long.': 'புதிய கடவுச்சொல் குறைந்தது 8 எழுத்துகள் நீளமாக இருக்க வேண்டும்.',
  'Password reset complete. You can now sign in with your new password.':
    'கடவுச்சொல் மீட்டமைப்பு முடிந்தது. இப்போது புதிய கடவுச்சொல்லுடன் உள்நுழையலாம்.',
  'Failed to reset password.': 'கடவுச்சொல்லை மீட்டமைக்க முடியவில்லை.',

  // ---- Navigation Headings & Items (Staff + Portal + Super Admin) ----
  'DASHBOARD': 'முகப்புப் பலகை',
  'MY TEACHING': 'எனது கற்பித்தல்',
  'CLASS & SUBJECTS': 'வகுப்பு & பாடங்கள்',
  'ATTENDANCE & EXAMS': 'வருகைப் பதிவு & தேர்வுகள்',
  'COMMUNICATION & LEAVE': 'தொடர்பு & விடுப்பு',
  'MY PROFILE': 'எனது சுயவிவரம்',
  'HOD OVERVIEW': 'துறைத் தலைவர் கண்ணோட்டம்',
  'DEPARTMENT MANAGEMENT': 'துறை மேலாண்மை',
  'MY TEACHING WORKSPACE': 'எனது கற்பித்தல் பணியிடம்',
  'ACCOUNT': 'கணக்கு',
  'CENTRAL OPERATIONS': 'மைய செயல்பாடுகள்',
  'SCHOOL MANAGEMENT': 'பள்ளி மேலாண்மை',
  'OTHER STAFF PORTAL': 'இதர பணியாளர் தளம்',
  'OPERATIONAL MODULES': 'செயல்பாட்டுத் தொகுதிகள்',
  'PLATFORM': 'தளம்',
  'Client Schools': 'வாடிக்கையாளர் பள்ளிகள்',
  'Client schools': 'வாடிக்கையாளர் பள்ளிகள்',
  'Trusts & School Groups': 'கல்வி அறக்கட்டளைகள் & பள்ளி குழுக்கள்',
  'School Groups & Trusts': 'பள்ளி குழுக்கள் & அறக்கட்டளைகள்',
  'Audit Trail': 'தணிக்கைத் தடம்',
  'Audit trail': 'தணிக்கைத் தடம்',
  'Platform overview': 'தள மேலோட்டம்',
  'Register school': 'பள்ளியைப் பதிவு செய்',
  'Register a school': 'புதிய பள்ளியைப் பதிவு செய்',
  'School profile': 'பள்ளி சுயவிவரம்',
  'My Work & Approvals': 'எனது பணிகள் & ஒப்புதல்கள்',
  'Admissions CRM': 'மாணவர் சேர்க்கை CRM',
  'My Timetable': 'எனது கால அட்டவணை',
  'My Classes': 'எனது வகுப்புகள்',
  'My Subjects': 'எனது பாடங்கள்',
  'My Workload & History': 'எனது பணிச்சுமை & வரலாறு',
  'Teaching Calendar': 'கற்பித்தல் நாட்காட்டி',
  'Student Directory': 'மாணவர் அடைவு',
  'Student Profiles': 'மாணவர் சுயவிவரங்கள்',
  'Lesson Planning': 'பாடத் திட்டமிடல்',
  'Teaching Resources': 'கற்பித்தல் வளங்கள்',
  'Attendance Management': 'வருகைப் பதிவு மேலாண்மை',
  'Homework & Assignments': 'வீட்டுப்பாடம் & பாடப்பணிகள்',
  'Assignment Evaluation': 'பாடப்பணி மதிப்பீடு',
  'Examinations & Marks': 'தேர்வுகள் & மதிப்பெண்கள்',
  'Student Performance': 'மாணவர் செயல்திறன்',
  'Parent Communication': 'பெற்றோர் தொடர்பு',
  'Leave & My Attendance': 'விடுப்பு & எனது வருகை',
  'My Salary & Payslips': 'எனது சம்பளம் & சம்பளப்பட்டியல்',
  'HOD Dashboard': 'துறைத் தலைவர் முகப்புப் பலகை',
  'Department Overview': 'துறை கண்ணோட்டம்',
  'Department Teachers': 'துறை ஆசிரியர்கள்',
  'Department Students': 'துறை மாணவர்கள்',
  'Dept Attendance & Leave': 'துறை வருகை & விடுப்பு',
  'Examination Marks Review': 'தேர்வு மதிப்பெண் மீளாய்வு',
  'Department Timetable': 'துறை கால அட்டவணை',
  'Department Reports': 'துறை அறிக்கைகள்',
  'Department Communication': 'துறை தொடர்பு',
  'Audit Logs': 'தணிக்கை பதிவுகள்',
  'My Students': 'எனது மாணவர்கள்',
  'Mark Class Attendance': 'வகுப்பு வருகைப் பதிவு',
  'Marks Entry': 'மதிப்பெண் பதிவு',
  'Operations Dashboard': 'செயல்பாட்டு முகப்புப் பலகை',
  'Accounts & Logins': 'கணக்குகள் & உள்நுழைவுகள்',
  'Admissions & Students': 'மாணவர் சேர்க்கை & மாணவர்கள்',
  'Staff & Role Allocations': 'பணியாளர் & பங்கு ஒதுக்கீடு',
  'Academic Administration': 'கல்வி நிர்வாகம்',
  'Timetable Management': 'கால அட்டவணை மேலாண்மை',
  'Fees & Finance': 'கட்டணம் & நிதி',
  'HR & Employee Records': 'மனிதவளம் & பணியாளர் பதிவுகள்',
  'Payroll, Payslips & Reports': 'சம்பளம், சம்பளப்பட்டியல் & அறிக்கைகள்',
  'Transport & Certificates': 'போக்குவரத்து & சான்றிதழ்கள்',
  'School Overview': 'பள்ளி மேலோட்டம்',
  'Department Management': 'துறை மேலாண்மை',
  'Student Management': 'மாணவர் மேலாண்மை',
  'Academic Management': 'கல்வி மேலாண்மை',
  'Examination Management': 'தேர்வு மேலாண்மை',
  'Fee & Admin Reports': 'கட்டணம் & நிர்வாக அறிக்கைகள்',
  'Reports & Analytics': 'அறிக்கைகள் & பகுப்பாய்வு',
  'My Teaching Dashboard': 'எனது கற்பித்தல் முகப்புப் பலகை',
  'Assigned Duties': 'ஒதுக்கப்பட்ட பணிகள்',
  'Duty Schedule': 'பணி அட்டவணை',
  'Leave Management': 'விடுப்பு மேலாண்மை',
  'Work Reports': 'பணி அறிக்கைகள்',
  'My Payslips': 'எனது சம்பளப்பட்டியல்',
  'Principal Leadership': 'முதல்வர் தலைமை',
  'Teacher Portal': 'ஆசிரியர் தளம்',
  'Portal': 'தளம்',
  'School Operations': 'பள்ளி செயல்பாடுகள்',
  'Search students or admission #...': 'மாணவர்கள் அல்லது சேர்க்கை எண்ணைத் தேடுங்கள்...',
  'Mark All Read': 'அனைத்தையும் படித்ததாகக் குறி',
  'Settings & Password': 'அமைப்புகள் & கடவுச்சொல்',
  'New': 'புதியது',
  'unread': 'படிக்காதவை',
  'unread updates': 'படிக்காத புதுப்பிப்புகள்',
  'Department': 'துறை',

  // ---- Portal Navigation & Chrome ----
  'My Children': 'எனது குழந்தைகள்',
  'Student Profile': 'மாணவர் சுயவிவரம்',
  'Examinations & Results': 'தேர்வுகள் & தேர்வு முடிவுகள்',
  'Learning Resources': 'கற்றல் வளங்கள்',
  'Fees & Payments': 'கட்டணம் & பணம் செலுத்துதல்',
  'Payment History': 'கட்டண வரலாறு',
  'Transport Information': 'போக்குவரத்து தகவல்',
  'School Events': 'பள்ளி நிகழ்வுகள்',
  'My Account': 'எனது கணக்கு',
  'My Attendance': 'எனது வருகைப் பதிவு',
  'Examination Results': 'தேர்வு முடிவுகள்',
  'Academic Progress': 'கல்வி முன்னேற்றம்',
  'Report Cards': 'மதிப்பெண் பட்டியல்கள்',
  'Learning Materials': 'கற்றல் பொருட்கள்',
  'MY CHILDREN': 'எனது குழந்தைகள்',
  'ACADEMICS': 'கல்வி',
  'FINANCIAL': 'நிதி',
  'SCHOOL': 'பள்ளி',
  'MY LEARNING': 'எனது கற்றல்',
  'MY PERFORMANCE': 'எனது செயல்திறன்',
  'Parent Workspace': 'பெற்றோர் பணியிடம்',
  'Student Workspace': 'மாணவர் பணியிடம்',
  'Parent Portal': 'பெற்றோர் தளம்',
  'Student Portal': 'மாணவர் தளம்',
  'Child:': 'குழந்தை:',
  'Notification Centre': 'அறிவிப்பு மையம்',
  'No notifications in this category.': 'இந்த வகையில் அறிவிப்புகள் இல்லை.',
  'Home': 'முகப்பு',
  'Children': 'குழந்தைகள்',
  'Notices': 'அறிவிப்புகள்',
  'Profile': 'சுயவிவரம்',

  // ---- Super Admin Console & Group / Role Controls ----
  'Super Admin sign in': 'சூப்பர் அட்மின் உள்நுழைவு',
  'Platform accounts are created through trusted provisioning only.': 'தளக் கணக்குகள் நம்பகமான வழிகளில் மட்டுமே உருவாக்கப்படுகின்றன.',
  'Run every school from one control plane.': 'அனைத்துப் பள்ளிகளையும் ஒரே கட்டுப்பாட்டு தளத்தில் இருந்து நிர்வகியுங்கள்.',
  'Platform email': 'தள மின்னஞ்சல்',
  'Sign in to Platform Control': 'தளக் கட்டுப்பாட்டில் உள்நுழைக',
  'Every client school, subscription and privileged action in one place.': 'அனைத்துப் பள்ளிகள், சந்தாக்கள் மற்றும் சிறப்பு நடவடிக்கைகள் ஒரே இடத்தில்.',
  'Every tenant registered on the XyraTech platform, with provisioning and subscription state.': 'XyraTech தளத்தில் பதிவு செய்யப்பட்ட அனைத்துப் பள்ளிகள் மற்றும் சந்தா விவரங்கள்.',
  'Manage multi-school education trusts, shared subscription plans, and group-wide feature settings.': 'பல பள்ளி கல்வி அறக்கட்டளைகள், பொதுச் சந்தாத் திட்டங்கள் மற்றும் குழு அம்சங்களை நிர்வகிக்கவும்.',
  'Create school group': 'பள்ளி குழுவை உருவாக்கு',
  'Education Trusts & Groups': 'கல்வி அறக்கட்டளைகள் & குழுக்கள்',
  'No school groups created': 'பள்ளி குழுக்கள் எதுவும் உருவாக்கப்படவில்லை',
  'Create a group to manage shared features and subscriptions across multiple schools.': 'பல பள்ளிகளில் அம்சங்கள் மற்றும் சந்தாக்களை நிர்வகிக்க ஒரு குழுவை உருவாக்கவும்.',
  'Select a school group': 'ஒரு பள்ளி குழுவைத் தேர்ந்தெடுக்கவும்',
  'MEMBER SCHOOLS': 'உறுப்பினர் பள்ளிகள்',
  'Add school to group': 'குழுவில் பள்ளியைச் சேர்',
  'Shared group plan': 'பொதுக் குழு திட்டம்',
  'GROUP FEATURE SETTINGS': 'குழு அம்ச அமைப்புகள்',
  'GROUP AUDIT HISTORY': 'குழு தணிக்கை வரலாறு',
  'Create School Group / Education Trust': 'பள்ளி குழு / கல்வி அறக்கட்டளை உருவாக்கு',
  'Group / Trust Name': 'குழு / அறக்கட்டளை பெயர்',
  'Group Code': 'குழு குறியீடு',
  'Description': 'விளக்கம்',
  'Shared Plan': 'பொதுத் திட்டம்',
  'Member Schools': 'உறுப்பினர் பள்ளிகள்',
  'Create group': 'குழுவை உருவாக்கு',
  'School Identity & Branding': 'பள்ளி அடையாளம் & பிராண்டிங்',
  'Custom logo, display name & colours shown in this school\'s portals': 'இந்தப் பள்ளியின் தளங்களில் காட்டப்படும் சின்னம், பெயர் மற்றும் வண்ணங்கள்',
  'Display name': 'காட்சிப் பெயர்',
  'Logo URL': 'சின்னத்தின் URL',
  'Profile image URL': 'சுயவிவரப் பட URL',
  'Primary colour': 'முதன்மை வண்ணம்',
  'Secondary colour': 'இரண்டாம் வண்ணம்',
  'Tagline / Motto': 'பள்ளி குறிக்கோள் / முழக்கம்',
  'Default school language': 'பள்ளியின் இயல்புநிலை மொழி',
  'Save branding': 'பிராண்டிங்கைச் சேமி',
  'Subscription & Feature Entitlements': 'சந்தா & அம்ச உரிமைகள்',
  'Plan lifecycle, billing status & per-school module overrides': 'திட்ட சுழற்சி, கட்டண நிலை & பள்ளி அம்ச மாற்றங்கள்',
  'Trust / Group': 'அறக்கட்டளை / குழு',
  'Plan': 'திட்டம்',
  'Lifecycle': 'சுழற்சி நிலை',
  'Payment status': 'கட்டண நிலை',
  'Grace days': 'சலுகை நாட்கள்',
  'Read-only access during overdue billing': 'கட்டணம் தாமதமாகும்போது படிக்க மட்டும் அணுகல்',
  'Update subscription': 'சந்தாவைப் புதுப்பி',
  'FEATURE ACCESS OVERRIDES (EFFECTIVE)': 'அம்ச அணுகல் மாற்றங்கள்',
  'ROLE-BASED FEATURE RESTRICTIONS': 'பங்கு அடிப்படையிலான அம்சக் கட்டுப்பாடுகள்',
  'Feature': 'அம்சம்',
  'Expiry date (optional)': 'காலாவதி தேதி (விருப்பம்)',
  'Apply role restriction': 'பங்குக் கட்டுப்பாட்டைச் செயல்படுத்து',
  'ROLE CHANGE HISTORY': 'பங்கு மாற்ற வரலாறு',
  'Location': 'இடம்',
  'School admin': 'பள்ளி நிர்வாகி',
  'Users': 'பயனர்கள்',
  'Registered': 'பதிவு செய்த தேதி',
  'All statuses': 'அனைத்து நிலைகள்',
  'Pending activation': 'செயல்பாட்டுக்காக காத்திருக்கிறது',
  'Search by school name, code or city': 'பள்ளி பெயர், குறியீடு அல்லது நகரத்தால் தேடு',
  'All schools': 'அனைத்துப் பள்ளிகள்',
  'All actions': 'அனைத்து நடவடிக்கைகள்',
  'Timestamp': 'நேர முத்திரை',
  'Actor': 'செயல்பட்டவர்',
  'Target': 'இலக்கு',
  'Register a client school': 'வாடிக்கையாளர் பள்ளியைப் பதிவு செய்',
  'Platform Control': 'தளக் கட்டுப்பாடு',
  'Sign out': 'வெளியேறு',
  'Signed in as': 'உள்நுழைந்தவர்',
  'Sign in failed. Please retry.': 'உள்நுழைவு தோல்வியடைந்தது. மீண்டும் முயற்சிக்கவும்.',
  'Enter your platform email and password.': 'உங்கள் தள மின்னஞ்சல் மற்றும் கடவுச்சொல்லை உள்ளிடவும்.',
  'Active subscriptions': 'செயல்பாட்டில் உள்ள சந்தாக்கள்',
  'School administrators': 'பள்ளி நிர்வாகிகள்',
  'Pending invitations': 'நிலுவையில் உள்ள அழைப்புகள்',
  'Awaiting administrator activation': 'நிர்வாகி செயல்பாட்டிற்காக காத்திருக்கிறது',
  'School registrations': 'பள்ளி பதிவுகள்',
  'Last six months of tenant provisioning': 'கடந்த ஆறு மாத பள்ளி பதிவுகள்',
  'Tenant status': 'பள்ளி நிலைகள்',
  'Provisioning lifecycle across all client schools': 'அனைத்துப் பள்ளிகளின் செயல்பாட்டு நிலை',
  'Recent platform activity': 'சமீபத்திய தள செயல்பாடுகள்',
  'Read-only audit entries generated by the platform engine': 'தள அமைப்பால் உருவாக்கப்பட்ட மாற்ற முடியாத தணிக்கை பதிவுகள்',
  'Plan mix': 'திட்ட கலவை',
  'Schools by subscription tier': 'சந்தா திட்டம் வாரியாக பள்ளிகள்',
  'View all client schools': 'அனைத்துப் பள்ளிகளையும் காண்க',
  'When': 'நேரம்',
  'Result': 'முடிவு',
  'No audit entries': 'தணிக்கை பதிவுகள் இல்லை',
  'Privileged actions will appear here as they occur.': 'சிறப்பு நடவடிக்கைகள் நடைபெறும்போது இங்கே தோன்றும்.',
  'School provisioned': 'பள்ளி உருவாக்கப்பட்டது',
  'Copy invitation link': 'அழைப்பு இணைப்பை நகலெடு',
  'Link copied': 'இணைப்பு நகலெடுக்கப்பட்டது',
  'Open school profile': 'பள்ளி சுயவிவரத்தைத் திற',
  'Register another school': 'மற்றொரு பள்ளியைப் பதிவு செய்',
  'Provision school': 'பள்ளியை உருவாக்கு',
  'School identity': 'பள்ளி அடையாளம்',
  'Contact & location': 'தொடர்பு & முகவரி',
  'Primary contact person': 'முதன்மை தொடர்பு நபர்',
  'Subscription plan': 'சந்தா திட்டம்',
  'Initial School Administrator': 'ஆரம்ப பள்ளி நிர்வாகி',
  'Back to schools': 'பள்ளிகளுக்குத் திரும்பு',
  'Activate School Administrator': 'பள்ளி நிர்வாகியைச் செயல்படுத்து',
  'Activate account': 'கணக்கைச் செயல்படுத்து',
  'Administrator account activated': 'நிர்வாகி கணக்கு செயல்படுத்தப்பட்டது',
  'Invitation unavailable': 'அழைப்பு கிடைக்கவில்லை',

  // ---- Smart Data Entry, Onboarding & Student 360 ----
  'Admissions & Student Records': 'மாணவர் சேர்க்கை & மாணவர் பதிவுகள்',
  'New Student Admission': 'புதிய மாணவர் சேர்க்கை',
  'Quick Add Student': 'விரைவு மாணவர் சேர்க்கை',
  'Bulk Import (Excel / CSV)': 'மொத்தப் பதிவேற்றம் (Excel / CSV)',
  'School Onboarding Wizard': 'பள்ளி தொடக்க வழிகாட்டி',
  'Missing Information Tracker': 'விடுபட்ட தகவல்கள் கண்காணிப்பு',
  'Parent Self-Registration': 'பெற்றோர் சுயப் பதிவு',
  'Academic Year Rollover': 'கல்வி ஆண்டு மாற்றம் & தேர்ச்சி',
  'Student Name': 'மாணவர் பெயர்',
  'Admission Number': 'சேர்க்கை எண்',
  'Auto-generate admission number': 'சேர்க்கை எண்ணை தானாக உருவாக்கு',
  'Date of Birth': 'பிறந்த தேதி',
  'Class': 'வகுப்பு',
  'Section': 'பிரிவு',
  'Primary Parent / Guardian Phone': 'முதன்மை பெற்றோர் / பாதுகாவலர் தொலைபேசி',
  'Search Existing Parent / Sibling Link': 'ஏற்கனவே உள்ள பெற்றோர் / சகோதரர் இணைப்பைத் தேடு',
  'Link Verified Sibling Parent': 'சரிபார்க்கப்பட்ட பெற்றோருடன் இணை',
  'Basic Information': 'அடிப்படைத் தகவல்கள்',
  'Parent / Guardian Information': 'பெற்றோர் / பாதுகாவலர் தகவல்கள்',
  'Academic Information': 'கல்வித் தகவல்கள்',
  'Address': 'முகவரி',
  'Medical Information': 'மருத்துவத் தகவல்கள்',
  'Documents': 'ஆவணங்கள்',
  'Additional Information': 'கூடுதல் தகவல்கள்',
  'Download Sample Template': 'மாதிரி படிவத்தைப் பதிவிறக்கு',
  'Upload File': 'கோப்பைப் பதிவேற்று',
  'Preview & Validate': 'முன்னோட்டம் & சரிபார்ப்பு',
  'Confirm Import': 'பதிவேற்றத்தை உறுதிப்படுத்து',
  'Download Error Report': 'பிழை அறிக்கையைப் பதிவிறக்கு',
  'OCR Document Assist': 'ஆவண OCR உதவி',
  'Create Registration Link': 'பதிவு இணைப்பை உருவாக்கு',
  'Send Bulk Reminders': 'மொத்த நினைவூட்டல்களை அனுப்பு',
  'Preview Rollover': 'மாற்ற முன்னோட்டம்',
  'Confirm Rollover': 'மாற்றத்தை உறுதிப்படுத்து',

  // ---- Report Cards, Fee Receipts & Shared Primitives ----
  'Report Card': 'மதிப்பெண் பட்டியல்',
  'Download Report Card': 'மதிப்பெண் பட்டியலைப் பதிவிறக்கு',
  'Subject': 'பாடம்',
  'Theory': 'எழுத்துத் தேர்வு',
  'Practical': 'செய்முறை',
  'Grade': 'தரம்',
  'Remarks': 'குறிப்புகள்',
  'CLASS TEACHER REMARKS': 'வகுப்பு ஆசிரியர் குறிப்புகள்',
  'Fee Schedule': 'கட்டண அட்டவணை',
  'Total Annual Fees': 'மொத்த ஆண்டுக் கட்டணம்',
  'Paid Amount': 'செலுத்திய தொகை',
  'Pending Balance': 'நிலுவைத் தொகை',
  'Next Due Date': 'அடுத்த செலுத்தும் தேதி',
  'View Payment History & Receipts': 'கட்டண வரலாறு & ரசீதுகளைப் பார்',
  'FEE RECEIPT': 'கட்டண ரசீது',
  'Receipt Number': 'ரசீது எண்',
  'Transaction ID': 'பரிவர்த்தனை எண்',
  'Payment Date': 'செலுத்திய தேதி',
  'Fee Category': 'கட்டண வகை',
  'Amount Paid': 'செலுத்திய தொகை',
  'Download Receipt': 'ரசீதைப் பதிவிறக்கு',
  'No Fee Schedule Available': 'கட்டண அட்டவணை இல்லை',
  'No Payment History Available': 'கட்டண வரலாறு இல்லை',
  'Switch Child': 'குழந்தையை மாற்று',
  'Welcome back,': 'மீண்டும் வருக,',
  'Subject-wise Marks': 'பாட வாரியான மதிப்பெண்கள்',
  'Preview Report Card': 'மதிப்பெண் பட்டியலைப் பார்',
  'Academic Profile & Enrolment': 'கல்வி சுயவிவரம் & சேர்க்கை',
  'Personal Information': 'தனிப்பட்ட தகவல்கள்',
  'Emergency Contact': 'அவசரத் தொடர்பு',
  'Rows per page': 'பக்கத்திற்கு வரிசைகள்',
  'No records found': 'பதிவுகள் எதுவும் இல்லை',
  'Admin Portal': 'நிர்வாக தளம்',
  'Staff Portal': 'பணியாளர் தளம்',
  'HOD Portal': 'துறைத் தலைவர் தளம்',
  'Class Teacher': 'வகுப்பு ஆசிரியர்',
  'Have an admission registration link or tracking code?': 'சேர்க்கை பதிவு இணைப்பு அல்லது கண்காணிப்புக் குறியீடு உள்ளதா?',
  'Track Application': 'விண்ணப்பத்தைக் கண்காணி',
  'Application Tracking': 'விண்ணப்ப கண்காணிப்பு',
  'Submit Registration': 'பதிவைச் சமர்ப்பி',
  'Check Status': 'நிலையைச் சரிபார்',
  'Receipt': 'ரசீது',
  'Method': 'முறை',
  'Receipt No.': 'ரசீது எண்',
  'Fee Type': 'கட்டண வகை',
  'Parent-Only Payment History': 'பெற்றோருக்கு மட்டுமேயான கட்டண வரலாறு',
  'Help & Faculty Support': 'உதவி & ஆசிரியர் ஆதரவு',
  'Frequently Asked Questions': 'அடிக்கடி கேட்கப்படும் கேள்விகள்',
  'Contact School Helpdesk': 'பள்ளி உதவி மையத்தைத் தொடர்பு கொள்ளவும்',
  'Submit Support Inquiry': 'ஆதரவு கோரிக்கையைச் சமர்ப்பி',
  'Mobile Number': 'கைபேசி எண்',
  'Residential Address': 'வீட்டு முகவரி',
  'Save Contact Information': 'தொடர்பு விவரங்களைச் சேமி',
  'Password & Account Security': 'கடவுச்சொல் & கணக்கு பாதுகாப்பு',
  'Current Password': 'தற்போதைய கடவுச்சொல்',
  'School Onboarding': 'பள்ளி தொடக்க அமைப்பு',
  'Resume Setup': 'அமைப்பைத் தொடரவும்',
  'Save & Continue': 'சேமித்து தொடரவும்',
  'Skip Optional Step': 'விருப்பப் படியைத் தவிர்',
  'Complete Setup': 'அமைப்பை நிறைவு செய்',
  'School Profile': 'பள்ளி சுயவிவரம்',
  'Academic Year': 'கல்வி ஆண்டு',
  'Classes & Sections': 'வகுப்புகள் & பிரிவுகள்',
  'Staff Information': 'பணியாளர் தகவல்கள்',
  'Student Information': 'மாணவர் தகவல்கள்',
  'Final Review': 'இறுதி மதிப்பாய்வு',
  'Promote / Transfer': 'தேர்ச்சி / இடமாற்றம்',
  'Profile (8 Sections)': 'சுயவிவரம் (8 பிரிவுகள்)',
  'Enquiries Pipeline': 'சேர்க்கை விசாரணைகள்',
  'Verification Queue': 'சரிபார்ப்பு வரிசை',
  'Copy URL': 'இணைப்பை நகலெடு',
  'Apply Reviewed Fields': 'மதிப்பாய்வு செய்த விவரங்களைப் பயன்படுத்து',
  'All Profiles': 'அனைத்து சுயவிவரங்கள்',
  'Incomplete Only': 'நிறைவடையாதவை மட்டும்',
  'Complete Profiles': 'நிறைவான சுயவிவரங்கள்',
  'Missing Docs': 'ஆவணங்கள் இல்லாதவை',
  'Missing Parent': 'பெற்றோர் விவரம் இல்லாதவை',
  'Missing Academic': 'கல்வி விவரம் இல்லாதவை',
  'Missing Contact': 'தொடர்பு விவரம் இல்லாதவை',
  'Save Section': 'பிரிவைச் சேமி',
  'Admissions & Enrolment CRM': 'மாணவர் சேர்க்கை CRM',
  'Complete Profile': 'சுயவிவரத்தை நிறைவு செய்',
  'Welcome,': 'நல்வரவு,',
  'Open Student Profile': 'மாணவர் சுயவிவரத்தைத் திற',
  'Linked Children': 'இணைக்கப்பட்ட குழந்தைகள்',
  'Manage Children': 'குழந்தைகளை நிர்வகி',
  'Attendance Percentage': 'வருகை சதவீதம்',
  'Upcoming Examinations': 'வரவிருக்கும் தேர்வுகள்',
  'Pending Fee Balance': 'நிலுவைக் கட்டணம்',
  'Upcoming Events': 'வரவிருக்கும் நிகழ்வுகள்',
  'Academic Overview': 'கல்வி மேலோட்டம்',
  'Fee Overview': 'கட்டண மேலோட்டம்',
  'Pending Assignments': 'நிலுவையில் உள்ள வீட்டுப்பாடங்கள்',
  'Academic Performance': 'கல்வி செயல்திறன்',
  'Full Timetable': 'முழு கால அட்டவணை',
  'Weekly View': 'வாராந்திரப் பார்வை',
  'Daily View': 'தினசரிப் பார்வை',
  'No Timetable Published': 'கால அட்டவணை வெளியிடப்படவில்லை',
  'Parent-Only Financial Section': 'பெற்றோருக்கு மட்டுமேயான நிதிப் பிரிவு',
  'Fee Structure Breakdown': 'கட்டண அமைப்பு விவரம்',
  'Fee Instalment Schedule': 'கட்டணத் தவணை அட்டவணை',
  'No Attendance Data Available': 'வருகைப் பதிவுத் தகவல் இல்லை',
  'Present Days': 'வந்த நாட்கள்',
  'Absent Days': 'வராத நாட்கள்',
  'Leave Days': 'விடுப்பு நாட்கள்',
  'Check-In': 'வருகை நேரம்',
  'Notes / Reason': 'குறிப்புகள் / காரணம்',
  'Recorded By': 'பதிவு செய்தவர்',
  'No Homework Assigned': 'வீட்டுப்பாடம் எதுவும் இல்லை',
  'No Children Linked Yet': 'குழந்தைகள் இன்னும் இணைக்கப்படவில்லை',
  'No Transport Data Available': 'போக்குவரத்துத் தகவல் இல்லை',
  'School Transport Not Availed': 'பள்ளிப் பேருந்து வசதி பயன்படுத்தப்படவில்லை',
  'Route & Stop Assignment': 'வழித்தடம் & நிறுத்த ஒதுக்கீடு',
  'School Announcements': 'பள்ளி அறிவிப்புகள்',
  'No Announcements Found': 'அறிவிப்புகள் எதுவும் இல்லை',
  'All Categories': 'அனைத்து வகைகளும்',
  'Category': 'வகை',
  'Unread': 'படிக்காதவை',
  'Read': 'படித்தவை',
  'School Events & Academic Calendar': 'பள்ளி நிகழ்வுகள் & கல்வி நாட்காட்டி',
  'No School Events Scheduled': 'பள்ளி நிகழ்வுகள் எதுவும் இல்லை',
  'No Scheduled Events': 'திட்டமிடப்பட்ட நிகழ்வுகள் இல்லை',
  'Parent-Teacher Communication Restricted': 'பெற்றோர்-ஆசிரியர் தொடர்பு கட்டுப்படுத்தப்பட்டது',
  'No Communication Thread Available': 'தொடர்புப் பதிவு இல்லை',
  'No Subjects Enrolled': 'பாடங்கள் எதுவும் சேர்க்கப்படவில்லை',
  'Browse Learning Materials': 'கற்றல் பொருட்களைப் பார்',
  'No Learning Resources Available': 'கற்றல் வளங்கள் இல்லை',
  'All Subjects': 'அனைத்துப் பாடங்களும்',
  'Total Assigned Classes': 'ஒதுக்கப்பட்ட வகுப்புகள்',
  'Total Assigned Subjects': 'ஒதுக்கப்பட்ட பாடங்கள்',
  "Today's Periods": 'இன்றைய பாடவேளைகள்',
  'Assigned Students': 'ஒதுக்கப்பட்ட மாணவர்கள்',
  'Attendance Pending': 'நிலுவையில் உள்ள வருகைப் பதிவு',
  'Homework Pending': 'நிலுவையில் உள்ள வீட்டுப்பாடம்',
  'Class Teacher Hub': 'வகுப்பு ஆசிரியர் மையம்',
  'Mark Attendance': 'வருகைப் பதிவு செய்',
  'Evaluate Submissions': 'பணிகளை மதிப்பிடு',
  'My Work & Central Approvals': 'எனது பணிகள் & மைய ஒப்புதல்கள்',
  'New Workflow Request': 'புதிய ஒப்புதல் கோரிக்கை',
  'No Pending Approvals': 'நிலுவையில் உள்ள ஒப்புதல்கள் இல்லை',
  'History': 'வரலாறு',
  'Account Settings & Security': 'கணக்கு அமைப்புகள் & பாதுகாப்பு',
  'Notifications & Display Preferences': 'அறிவிப்பு & காட்சி விருப்பங்கள்',
  'Password & Session Security': 'கடவுச்சொல் & அமர்வு பாதுகாப்பு',
  'Account & Login Management': 'கணக்கு & உள்நுழைவு மேலாண்மை',
  'Create Login Account': 'உள்நுழைவு கணக்கை உருவாக்கு',
  'Fees & Finance Administration': 'கட்டணம் & நிதி நிர்வாகம்',
  'Total Annual Receivable': 'மொத்த ஆண்டு வரவேண்டிய கட்டணம்',
  'Collected Revenue': 'வசூலிக்கப்பட்ட வருவாய்',
  'Outstanding Balance': 'நிலுவைத் தொகை',
  'Collect Fee': 'கட்டணம் வசூலி',
  'Concession': 'சலுகை',
  'Principal Executive Console': 'முதல்வர் நிர்வாகப் பலகை',
  'Approvals Hub': 'ஒப்புதல் மையம்',
  'My Teaching Workspace': 'எனது கற்பித்தல் பணியிடம்',
  'Total Students': 'மொத்த மாணவர்கள்',
  'Total Teachers': 'மொத்த ஆசிரியர்கள்',
  'Departments': 'துறைகள்',
  "Today's Attendance": 'இன்றைய வருகைப் பதிவு',
  'Pending Approvals': 'நிலுவையில் உள்ள ஒப்புதல்கள்',
  'HOD Workspace': 'துறைத் தலைவர் பணியிடம்',
  'Department Subjects': 'துறை பாடங்கள்',
  'Dept Teacher Attendance': 'துறை ஆசிரியர் வருகை',
  'Syllabus Completion': 'பாடத்திட்ட நிறைவு',
  'Pending Marks Reviews': 'மதிப்பெண் மீளாய்வுகள்',
  'Unread Alerts': 'படிக்காத அறிவிப்புகள்',
  'Modules & Workspaces': 'தொகுதிகள் மற்றும் பணியிடங்கள்',
  'Modules & Workspace Configuration': 'தொகுதிகள் மற்றும் பணியிட அமைப்பு',
  'School Modules': 'பள்ளித் தொகுதிகள்',
  'Workspaces & Actions': 'பணியிடங்கள் மற்றும் செயல்கள்',
  'User Exceptions': 'பயனர் விதிவிலக்குகள்',
  'Configuration History': 'அமைப்பு வரலாறு',
  'Fee & Finance Management': 'கட்டணம் & நிதி மேலாண்மை',
  'Human Resources': 'மனித வளம்',
  'Payroll': 'சம்பளப் பட்டியல்',
  'Hostel': 'விடுதி',
  'Inventory': 'சரக்கு & சொத்துகள்',
  'Certificates & Records': 'சான்றிதழ்கள் & ஆவணங்கள்',
  'Principal Workspace': 'முதல்வர் பணியிடம்',
  'Teacher Workspace': 'ஆசிரியர் பணியிடம்',
  'Administrative Workspace': 'நிர்வாகப் பணியிடம்',
  'Finance Workspace': 'நிதிப் பணியிடம்',
  'HR Workspace': 'மனித வளப் பணியிடம்',
  'Other Staff Workspace': 'பிற பணியாளர் பணியிடம்',
  'Permitted Actions': 'அனுமதிக்கப்பட்ட செயல்கள்',
  'Create': 'உருவாக்கு',
  'Publish': 'வெளியிடு',
  'Export': 'ஏற்றுமதி',
  'Save Changes': 'மாற்றங்களைச் சேமி',
  'Restore Default': 'இயல்புநிலையை மீட்டமை',
  'Create Custom Workspace': 'தனிப்பயன் பணியிடம் உருவாக்கு',
  'Module Disabled': 'தொகுதி முடக்கப்பட்டுள்ளது',
  'Return to Dashboard': 'முகப்புப் பலகைக்குத் திரும்பு',
};

interface BindUserLanguageOptions {
  userId?: string | null;
  userPreferredLanguage?: Language | null;
  schoolDefaultLanguage?: Language | null;
  onPersist?: (lang: Language) => Promise<void> | void;
}

interface LanguageContextValue {
  language: Language;
  setLanguage: (language: Language) => void;
  toggleLanguage: () => void;
  bindUserLanguage: (opts: BindUserLanguageOptions | null) => void;
  t: (english: string) => string;
  formatDate: (date: string | Date) => string;
  formatNumber: (value: number) => string;
  formatCurrency: (value: number, symbol?: string) => string;
}

function readStoredLanguage(userId?: string | null): Language | null {
  if (typeof window === 'undefined') return null;
  try {
    if (userId) {
      const userVal = window.localStorage.getItem(`${LANGUAGE_STORAGE_KEY}.user.${userId}`);
      if (userVal === 'ta' || userVal === 'en') return userVal;
      return null;
    }
    const globalVal = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (globalVal === 'ta' || globalVal === 'en') return globalVal;
    return null;
  } catch {
    return null;
  }
}

const LanguageContext = createContext<LanguageContextValue>({
  language: 'en',
  setLanguage: () => undefined,
  toggleLanguage: () => undefined,
  bindUserLanguage: () => undefined,
  t: (english) => english,
  formatDate: (d) => String(d),
  formatNumber: (v) => String(v),
  formatCurrency: (v, s = '₹') => `${s}${v}`,
});

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(() => readStoredLanguage() || 'en');
  const activeUserIdRef = useRef<string | null>(null);
  const persistCallbackRef = useRef<((lang: Language) => Promise<void> | void) | undefined>(undefined);

  useEffect(() => {
    document.documentElement.lang = language === 'ta' ? 'ta' : 'en';
    try {
      if (activeUserIdRef.current) {
        window.localStorage.setItem(`${LANGUAGE_STORAGE_KEY}.user.${activeUserIdRef.current}`, language);
      } else {
        window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
      }
    } catch {
      // Storage may be unavailable (private mode); selection still works in-session.
    }
  }, [language]);

  const setLanguage = useCallback((next: Language) => {
    setLanguageState(next);
    try {
      if (activeUserIdRef.current) {
        window.localStorage.setItem(`${LANGUAGE_STORAGE_KEY}.user.${activeUserIdRef.current}`, next);
      } else {
        window.localStorage.setItem(LANGUAGE_STORAGE_KEY, next);
      }
    } catch {
      // ignore storage failures
    }
    if (persistCallbackRef.current) {
      Promise.resolve(persistCallbackRef.current(next)).catch(() => undefined);
    }
  }, []);

  const toggleLanguage = useCallback(() => {
    setLanguageState((prev) => {
      const next: Language = prev === 'en' ? 'ta' : 'en';
      if (persistCallbackRef.current) {
        Promise.resolve(persistCallbackRef.current(next)).catch(() => undefined);
      }
      return next;
    });
  }, []);

  const bindUserLanguage = useCallback((opts: BindUserLanguageOptions | null) => {
    if (!opts || !opts.userId) {
      activeUserIdRef.current = null;
      persistCallbackRef.current = undefined;
      return;
    }
    activeUserIdRef.current = opts.userId;
    persistCallbackRef.current = opts.onPersist;
    const perUserStored = readStoredLanguage(opts.userId);
    const resolved: Language =
      opts.userPreferredLanguage ||
      perUserStored ||
      opts.schoolDefaultLanguage ||
      'en';
    setLanguageState(resolved);
  }, []);

  const t = useCallback(
    (english: string) => {
      if (language !== 'ta') return english;
      const translated = TA[english];
      if (translated) return translated;
      const isDev = typeof import.meta !== 'undefined' && Boolean((import.meta as any).env?.DEV);
      if (isDev && english && !warnedMissingKeys.has(english)) {
        warnedMissingKeys.add(english);
        console.warn(`[i18n] Missing Tamil translation for key: "${english}"`);
      }
      return english;
    },
    [language]
  );

  const locale = language === 'ta' ? 'ta-IN' : 'en-IN';

  const formatDate = useCallback(
    (date: string | Date) => {
      const d = date instanceof Date ? date : new Date(date);
      if (Number.isNaN(d.getTime())) return String(date);
      return d.toLocaleDateString(locale, { day: '2-digit', month: 'short', year: 'numeric' });
    },
    [locale]
  );

  const formatNumber = useCallback(
    (value: number) => new Intl.NumberFormat(locale).format(value),
    [locale]
  );

  const formatCurrency = useCallback(
    (value: number, symbol = '₹') =>
      `${symbol}${new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(value)}`,
    [locale]
  );

  const value = useMemo(
    () => ({ language, setLanguage, toggleLanguage, bindUserLanguage, t, formatDate, formatNumber, formatCurrency }),
    [language, setLanguage, toggleLanguage, bindUserLanguage, t, formatDate, formatNumber, formatCurrency]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export const useLanguage = () => useContext(LanguageContext);

/** Compact English / தமிழ் selector used on every sign-in screen and in the app shell. */
export const LanguageSwitcher: React.FC<{
  size?: 'small' | 'medium';
  sx?: object;
  tone?: 'light' | 'dark';
}> = ({ size = 'small', sx, tone = 'light' }) => {
  const { language, setLanguage } = useLanguage();
  const dark = tone === 'dark';

  return (
    <Box
      sx={[
        {
          display: 'inline-flex',
          alignItems: 'center',
          gap: 0.5,
          border: `1px solid ${dark ? 'rgba(148,163,184,0.35)' : '#e2e8f0'}`,
          borderRadius: 2,
          px: 0.75,
          py: 0.25,
          bgcolor: dark ? 'rgba(255,255,255,0.04)' : '#ffffff',
          flexShrink: 0,
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <TranslateIcon sx={{ fontSize: 16, color: dark ? '#94a3b8' : '#64748b' }} />
      <ToggleButtonGroup
        size={size}
        exclusive
        value={language}
        onChange={(_e, next: Language | null) => next && setLanguage(next)}
        aria-label="Select application language"
        sx={{
          '& .MuiToggleButton-root': {
            border: 'none',
            px: 1,
            py: 0.25,
            textTransform: 'none',
            fontSize: '0.75rem',
            fontWeight: 700,
            lineHeight: 1.4,
            color: dark ? '#cbd5e1' : '#475569',
            '&.Mui-selected': {
              bgcolor: dark ? 'rgba(56,189,248,0.2)' : '#e0f2fe',
              color: dark ? '#bae6fd' : '#0369a1',
              '&:hover': { bgcolor: dark ? 'rgba(56,189,248,0.3)' : '#bae6fd' },
            },
          },
        }}
      >
        {LANGUAGE_OPTIONS.map((option) => (
          <ToggleButton key={option.value} value={option.value} aria-label={option.label}>
            {option.label}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
    </Box>
  );
};
