import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Box, ToggleButton, ToggleButtonGroup } from '@mui/material';
import { TranslateOutlined as TranslateIcon } from '@mui/icons-material';

export type Language = 'en' | 'ta';

export const LANGUAGE_STORAGE_KEY = 'xyratech.language';

export const LANGUAGE_OPTIONS: Array<{ value: Language; label: string }> = [
  { value: 'en', label: 'English' },
  { value: 'ta', label: 'தமிழ்' },
];

/**
 * Tamil dictionary. Keys are the English source strings used directly in the
 * UI, so `t('Password')` returns Tamil when Tamil is selected and the English
 * text itself when it is not. Untranslated strings fall back safely to English.
 */
const TA: Record<string, string> = {
  // ---- Common ----
  'Password': 'கடவுச்சொல்',
  'Role': 'பங்கு',
  'Remember me': 'என்னை நினைவில் வை',
  'Forgot password?': 'கடவுச்சொல் மறந்ததா?',
  'Cancel': 'ரத்து',
  'Done': 'முடிந்தது',
  'Settings': 'அமைப்புகள்',
  'My Profile': 'எனது சுயவிவரம்',
  'Sign Out': 'வெளியேறு',
  'Attendance': 'வருகைப்பதிவு',
  'Announcements': 'அறிவிப்புகள்',
  'Notifications': 'தகவல்கள்',
  'Communication': 'தொடர்பு',
  'Help & Support': 'உதவி & ஆதரவு',
  'Dashboard': 'டாஷ்போர்டு',

  // ---- Staff login: branding ----
  'School Staff & Academic Operations': 'பள்ளி பணியாளர் & கல்வி செயல்பாடுகள்',
  'Role-Enforced Faculty & Principal Gateway': 'பங்கு அடிப்படையிலான ஆசிரியர் & முதல்வர் நுழைவு',
  'Unified Workspace for School Leadership & Teachers': 'பள்ளி தலைமை & ஆசிரியர்களுக்கான ஒருங்கிணைந்த பணியிடம்',
  'Manage assigned classrooms, daily student attendance, assignments and evaluations, examination marks entry, and parent communication from a single central academic system.':
    'ஒதுக்கப்பட்ட வகுப்புகள், தினசரி மாணவர் வருகைப்பதிவு, பாடப்பணிகள் மற்றும் மதிப்பீடுகள், தேர்வு மதிப்பெண் பதிவு மற்றும் பெற்றோர் தொடர்பு ஆகியவற்றை ஒரே மையக் கல்வி அமைப்பில் இருந்து நிர்வகிக்கவும்.',
  'Leadership': 'தலைமை',
  'Principal approvals & school-wide oversight': 'முதல்வர் ஒப்புதல்கள் & பள்ளி முழுவதற்குமான மேற்பார்வை',
  'Class & Subject Teachers': 'வகுப்பு & பாட ஆசிரியர்கள்',
  'Rosters, attendance, homework & marks': 'பெயர்ப்பட்டியல், வருகைப்பதிவு, வீட்டுப்பாடம் & மதிப்பெண்கள்',
  'HoD & Assistant Faculty': 'துறைத்தலைவர் & உதவி ஆசிரியர்கள்',
  'Role-scoped department & classroom tools': 'பங்கு சார்ந்த துறை & வகுப்பறை கருவிகள்',
  'XyraTech Public Academy (XYRA-BLR-01) • Academic Year 2026–2027':
    'XyraTech பொதுப் பள்ளி (XYRA-BLR-01) • கல்வி ஆண்டு 2026–2027',

  // ---- Staff login: form ----
  'School Staff Sign In': 'பள்ளி பணியாளர் உள்நுழைவு',
  'Principals & Teachers sign in with one shared portal': 'முதல்வர்கள் & ஆசிரியர்கள் ஒரே பொதுவான தளத்தில் உள்நுழையுங்கள்',
  'Your workspace dashboard and classroom permissions are resolved automatically upon authentication.':
    'உள்நுழைந்தவுடன் உங்கள் பணியிட டாஷ்போர்டு மற்றும் வகுப்பறை அனுமதிகள் தானாகவே அமைக்கப்படும்.',
  'Username, Email, Mobile, or Employee ID': 'பயனர்பெயர், மின்னஞ்சல், மொபைல் அல்லது பணியாளர் எண்',
  'Staff Email, Username, Mobile, or Employee ID': 'பணியாளர் மின்னஞ்சல், பயனர்பெயர், மொபைல் அல்லது பணியாளர் எண்',
  'Select your role': 'உங்கள் பங்கைத் தேர்ந்தெடுக்கவும்',
  'Sign In to Staff Portal': 'பணியாளர் தளத்தில் உள்நுழைக',
  'Illustrative Demo Staff Accounts': 'மாதிரி பணியாளர் கணக்குகள்',
  'IT & Administration Support': 'IT & நிர்வாக உதவி',
  'Parent or Student?': 'பெற்றோரா அல்லது மாணவரா?',
  'Open Parent & Student Portal': 'பெற்றோர் & மாணவர் தளத்தைத் திற',

  // ---- Roles ----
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

  // ---- Staff password reset ----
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

  // ---- Staff login: errors ----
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

  // ---- Portal login ----
  'Connected Family & Student Portal': 'இணைக்கப்பட்ட குடும்பம் & மாணவர் தளம்',
  'Academic Year 2026–2027': 'கல்வி ஆண்டு 2026–2027',
  'One unified portal for families and students.': 'குடும்பங்கள் மற்றும் மாணவர்களுக்கான ஒரே ஒருங்கிணைந்த தளம்.',
  'Track daily attendance, timetables, homework assignments, learning resources, examination report cards, school notices, and fee receipts from a single secure workspace.':
    'தினசரி வருகைப்பதிவு, நேர அட்டவணை, வீட்டுப்பாடம், கற்றல் வளங்கள், தேர்வு மதிப்பெண் பட்டியல், பள்ளி அறிவிப்புகள் மற்றும் கட்டண ரசீதுகளை ஒரே பாதுகாப்பான பணியிடத்தில் பாருங்கள்.',
  'Role-based access control automatically routes parents and students after sign-in.':
    'பங்கு அடிப்படையிலான அணுகல் கட்டுப்பாடு, உள்நுழைந்த பிறகு பெற்றோர் மற்றும் மாணவர்களை தானாகவே சரியான இடத்திற்கு அழைத்துச் செல்லும்.',
  'School Code: XYRA-BLR-01': 'பள்ளி குறியீடு: XYRA-BLR-01',
  'Portal Sign In': 'தள உள்நுழைவு',
  'Sign in with your registered mobile number, email address, or username.':
    'பதிவு செய்யப்பட்ட மொபைல் எண், மின்னஞ்சல் முகவரி அல்லது பயனர்பெயர் மூலம் உள்நுழையவும்.',
  'Email, Mobile Number, or Username': 'மின்னஞ்சல், மொபைல் எண் அல்லது பயனர்பெயர்',
  'Sign In to Portal': 'தளத்தில் உள்நுழைக',
  'DEVELOPMENT DEMO CREDENTIALS (CLICK TO FILL)': 'வளர்ச்சி மாதிரி சான்றுகள் (நிரப்ப கிளிக் செய்யவும்)',
  'Need access help? Contact School Helpdesk:': 'அணுகல் உதவி தேவையா? பள்ளி உதவி மையத்தைத் தொடர்பு கொள்ளவும்:',
  'Account Verification & Password Reset': 'கணக்கு சரிபார்ப்பு & கடவுச்சொல் மீட்டமைப்பு',
  'Verify': 'சரிபார்',
  'Reset': 'மீட்டமை',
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

  // ---- Staff navigation: group headings ----
  'DASHBOARD': 'டாஷ்போர்டு',
  'MY TEACHING': 'எனது கற்பித்தல்',
  'CLASS & SUBJECTS': 'வகுப்பு & பாடங்கள்',
  'ATTENDANCE & EXAMS': 'வருகைப்பதிவு & தேர்வுகள்',
  'COMMUNICATION & LEAVE': 'தொடர்பு & விடுப்பு',
  'MY PROFILE': 'எனது சுயவிவரம்',
  'HOD OVERVIEW': 'துறைத் தலைவர் கண்ணோட்டம்',
  'DEPARTMENT MANAGEMENT': 'துறை நிர்வாகம்',
  'MY TEACHING WORKSPACE': 'எனது கற்பித்தல் பணியிடம்',
  'ACCOUNT': 'கணக்கு',
  'CENTRAL OPERATIONS': 'மைய செயல்பாடுகள்',
  'SCHOOL MANAGEMENT': 'பள்ளி நிர்வாகம்',
  'OTHER STAFF PORTAL': 'இதர பணியாளர் தளம்',
  'OPERATIONAL MODULES': 'செயல்பாட்டுத் தொகுதிகள்',

  // ---- Staff navigation: items ----
  'My Timetable': 'எனது நேர அட்டவணை',
  'My Classes': 'எனது வகுப்புகள்',
  'My Subjects': 'எனது பாடங்கள்',
  'My Workload & History': 'எனது பணிச்சுமை & வரலாறு',
  'Teaching Calendar': 'கற்பித்தல் நாட்காட்டி',
  'Student Directory': 'மாணவர் அடைவு',
  'Student Profiles': 'மாணவர் சுயவிவரங்கள்',
  'Lesson Planning': 'பாடத் திட்டமிடல்',
  'Teaching Resources': 'கற்பித்தல் வளங்கள்',
  'Attendance Management': 'வருகைப்பதிவு நிர்வாகம்',
  'Homework & Assignments': 'வீட்டுப்பாடம் & பாடப்பணிகள்',
  'Assignment Evaluation': 'பாடப்பணி மதிப்பீடு',
  'Examinations & Marks': 'தேர்வுகள் & மதிப்பெண்கள்',
  'Student Performance': 'மாணவர் செயல்திறன்',
  'Parent Communication': 'பெற்றோர் தொடர்பு',
  'Leave & My Attendance': 'விடுப்பு & எனது வருகைப்பதிவு',
  'My Salary & Payslips': 'எனது சம்பளம் & சம்பளப்பட்டியல்',
  'HOD Dashboard': 'துறைத் தலைவர் டாஷ்போர்டு',
  'Department Overview': 'துறை கண்ணோட்டம்',
  'Department Teachers': 'துறை ஆசிரியர்கள்',
  'Department Students': 'துறை மாணவர்கள்',
  'Dept Attendance & Leave': 'துறை வருகைப்பதிவு & விடுப்பு',
  'Examination Marks Review': 'தேர்வு மதிப்பெண் மீளாய்வு',
  'Department Timetable': 'துறை நேர அட்டவணை',
  'Department Reports': 'துறை அறிக்கைகள்',
  'Department Communication': 'துறை தொடர்பு',
  'Audit Logs': 'தணிக்கை பதிவுகள்',
  'My Students': 'எனது மாணவர்கள்',
  'Mark Class Attendance': 'வகுப்பு வருகைப்பதிவு',
  'Marks Entry': 'மதிப்பெண் பதிவு',
  'Operations Dashboard': 'செயல்பாட்டு டாஷ்போர்டு',
  'Accounts & Logins': 'கணக்குகள் & உள்நுழைவுகள்',
  'Admissions & Students': 'சேர்க்கை & மாணவர்கள்',
  'Staff & Role Allocations': 'பணியாளர் & பங்கு ஒதுக்கீடு',
  'Academic Administration': 'கல்வி நிர்வாகம்',
  'Timetable Management': 'நேர அட்டவணை நிர்வாகம்',
  'Fees & Finance': 'கட்டணம் & நிதி',
  'HR & Employee Records': 'மனிதவளம் & பணியாளர் பதிவுகள்',
  'Payroll, Payslips & Reports': 'சம்பளம், சம்பளப்பட்டியல் & அறிக்கைகள்',
  'Transport & Certificates': 'போக்குவரத்து & சான்றிதழ்கள்',
  'School Overview': 'பள்ளி கண்ணோட்டம்',
  'Department Management': 'துறை நிர்வாகம்',
  'Staff Management': 'பணியாளர் நிர்வாகம்',
  'Student Management': 'மாணவர் நிர்வாகம்',
  'Academic Management': 'கல்வி நிர்வாகம்',
  'Examination Management': 'தேர்வு நிர்வாகம்',
  'Fee & Admin Reports': 'கட்டணம் & நிர்வாக அறிக்கைகள்',
  'Approvals': 'ஒப்புதல்கள்',
  'Reports & Analytics': 'அறிக்கைகள் & பகுப்பாய்வு',
  'Audit Trail': 'தணிக்கைத் தடம்',
  'My Teaching Dashboard': 'எனது கற்பித்தல் டாஷ்போர்டு',
  'Assigned Duties': 'ஒதுக்கப்பட்ட பணிகள்',
  'Duty Schedule': 'பணி அட்டவணை',
  'Leave Management': 'விடுப்பு நிர்வாகம்',
  'Work Reports': 'பணி அறிக்கைகள்',
  'My Payslips': 'எனது சம்பளப்பட்டியல்',
  'Principal Leadership': 'முதல்வர் தலைமை',
  'Teacher Portal': 'ஆசிரியர் தளம்',
  'Portal': 'தளம்',
  'School Operations': 'பள்ளி செயல்பாடுகள்',

  // ---- Staff shell chrome ----
  'Search students or admission #...': 'மாணவர்கள் அல்லது சேர்க்கை எண்ணைத் தேடுங்கள்...',
  'Mark All Read': 'அனைத்தையும் படித்ததாகக் குறி',
  'Settings & Password': 'அமைப்புகள் & கடவுச்சொல்',
  'New': 'புதியது',
  'unread': 'படிக்காதவை',
  'unread updates': 'படிக்காத புதுப்பிப்புகள்',

  // ---- Portal navigation ----
  'My Children': 'எனது குழந்தைகள்',
  'Student Profile': 'மாணவர் சுயவிவரம்',
  'Examinations & Results': 'தேர்வுகள் & முடிவுகள்',
  'Timetable': 'நேர அட்டவணை',
  'Learning Resources': 'கற்றல் வளங்கள்',
  'Fees & Payments': 'கட்டணம் & பணம் செலுத்துதல்',
  'Payment History': 'கட்டண வரலாறு',
  'Transport Information': 'போக்குவரத்து தகவல்',
  'School Events': 'பள்ளி நிகழ்வுகள்',
  'My Account': 'எனது கணக்கு',
  'My Attendance': 'எனது வருகைப்பதிவு',
  'Examination Results': 'தேர்வு முடிவுகள்',
  'Academic Progress': 'கல்வி முன்னேற்றம்',
  'Report Cards': 'மதிப்பெண் அறிக்கைகள்',
  'Learning Materials': 'கற்றல் பொருட்கள்',
  'MY CHILDREN': 'எனது குழந்தைகள்',
  'ACADEMICS': 'கல்வி',
  'FINANCIAL': 'நிதி',
  'SCHOOL': 'பள்ளி',
  'MY LEARNING': 'எனது கற்றல்',
  'MY PERFORMANCE': 'எனது செயல்திறன்',

  // ---- Portal shell chrome ----
  'Parent Workspace': 'பெற்றோர் பணியிடம்',
  'Student Workspace': 'மாணவர் பணியிடம்',
  'Parent Portal': 'பெற்றோர் தளம்',
  'Student Portal': 'மாணவர் தளம்',
  'Child:': 'குழந்தை:',
  'Notification Centre': 'தகவல் மையம்',
  'No notifications in this category.': 'இந்த வகையில் தகவல்கள் இல்லை.',
  'All': 'அனைத்தும்',
  'Home': 'முகப்பு',
  'Children': 'குழந்தைகள்',
  'Fees': 'கட்டணம்',
  'Notices': 'அறிவிப்புகள்',
  'Results': 'முடிவுகள்',
  'Profile': 'சுயவிவரம்',
  'Homework': 'வீட்டுப்பாடம்',
};

interface LanguageContextValue {
  language: Language;
  setLanguage: (language: Language) => void;
  toggleLanguage: () => void;
  t: (english: string) => string;
}

function readStoredLanguage(): Language {
  if (typeof window === 'undefined') return 'en';
  try {
    return window.localStorage.getItem(LANGUAGE_STORAGE_KEY) === 'ta' ? 'ta' : 'en';
  } catch {
    return 'en';
  }
}

const LanguageContext = createContext<LanguageContextValue>({
  language: 'en',
  setLanguage: () => undefined,
  toggleLanguage: () => undefined,
  t: (english) => english,
});

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(readStoredLanguage);

  useEffect(() => {
    document.documentElement.lang = language === 'ta' ? 'ta' : 'en';
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    } catch {
      // Storage may be unavailable (private mode); selection still works in-session.
    }
  }, [language]);

  const setLanguage = useCallback((next: Language) => setLanguageState(next), []);
  const toggleLanguage = useCallback(
    () => setLanguageState((prev) => (prev === 'en' ? 'ta' : 'en')),
    []
  );

  const t = useCallback(
    (english: string) => (language === 'ta' ? TA[english] ?? english : english),
    [language]
  );

  const value = useMemo(
    () => ({ language, setLanguage, toggleLanguage, t }),
    [language, setLanguage, toggleLanguage, t]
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
