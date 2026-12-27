; EMBER DESKTOP installer. For the current user only, so no administrator rights are needed.
Unicode true
SetCompressor /SOLID lzma
!include MUI2.nsh
!include LogicLib.nsh
Name "EMBER DESKTOP"
OutFile "out/EMBER-DESKTOP-Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\EMBER DESKTOP"
InstallDirRegKey HKCU "Software\EMBER DESKTOP" "folder"
RequestExecutionLevel user
BrandingText "EMBER"
!define MUI_ICON "src-tauri/icons/icon.ico"
!define MUI_UNICON "src-tauri/icons/icon.ico"
!define MUI_FINISHPAGE_RUN "$INSTDIR\EMBER DESKTOP.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Start EMBER DESKTOP"
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
!define UN "Software\Microsoft\Windows\CurrentVersion\Uninstall\EMBER DESKTOP"
!define WV "Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}"
VIProductVersion "1.1.0.0"
VIAddVersionKey "ProductName" "EMBER DESKTOP"
VIAddVersionKey "FileDescription" "EMBER DESKTOP installer"
VIAddVersionKey "FileVersion" "1.1.0"
VIAddVersionKey "LegalCopyright" "GPL"
Function .onInit
  ; Windows 11 and current Windows 10 have WebView2. Say so if it is missing.
  ReadRegStr $0 HKLM "SOFTWARE\WOW6432Node\${WV}" "pv"
  ${If} $0 == ""
    ReadRegStr $0 HKCU "Software\${WV}" "pv"
  ${EndIf}
  ${If} $0 == ""
    MessageBox MB_OK|MB_ICONINFORMATION "EMBER DESKTOP needs the Microsoft Edge WebView2 Runtime, which was not found on this computer.$\r$\n$\r$\nInstalling goes on. If EMBER DESKTOP does not open afterwards, get 'Evergreen Bootstrapper' from:$\r$\nhttps://developer.microsoft.com/microsoft-edge/webview2/" /SD IDOK
  ${EndIf}
FunctionEnd
Function busy
  IfFileExists "$INSTDIR\EMBER DESKTOP.exe" 0 free
  again:
  ClearErrors
  FileOpen $1 "$INSTDIR\EMBER DESKTOP.exe" a
  IfErrors 0 closed
  MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "EMBER DESKTOP is open. Close it first." /SD IDCANCEL IDRETRY again
  Abort
  closed:
  FileClose $1
  free:
FunctionEnd
Section
  Call busy
  RMDir /r "$INSTDIR\resources"
  SetOutPath "$INSTDIR"
  File "out/app/EMBER DESKTOP.exe"
  File "out/app/WebView2Loader.dll"
  File /r "out/app/resources"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$SMPROGRAMS\EMBER DESKTOP.lnk" "$INSTDIR\EMBER DESKTOP.exe"
  CreateShortcut "$DESKTOP\EMBER DESKTOP.lnk" "$INSTDIR\EMBER DESKTOP.exe"
  WriteRegStr HKCU "Software\EMBER DESKTOP" "folder" "$INSTDIR"
  WriteRegStr HKCU "${UN}" "DisplayName" "EMBER DESKTOP"
  WriteRegStr HKCU "${UN}" "DisplayVersion" "1.1.0"
  WriteRegStr HKCU "${UN}" "Publisher" "EMBER"
  WriteRegStr HKCU "${UN}" "DisplayIcon" "$INSTDIR\EMBER DESKTOP.exe"
  WriteRegStr HKCU "${UN}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${UN}" "NoModify" 1
  WriteRegDWORD HKCU "${UN}" "NoRepair" 1
SectionEnd
Section "Uninstall"
  ; only what was installed. Music, settings and backups stay.
  Delete "$INSTDIR\EMBER DESKTOP.exe"
  Delete "$INSTDIR\WebView2Loader.dll"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir /r "$INSTDIR\resources"
  RMDir "$INSTDIR"
  Delete "$SMPROGRAMS\EMBER DESKTOP.lnk"
  Delete "$DESKTOP\EMBER DESKTOP.lnk"
  DeleteRegKey HKCU "${UN}"
  DeleteRegKey HKCU "Software\EMBER DESKTOP"
SectionEnd
