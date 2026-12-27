; EMBER DESKTOP installer. For the current user only, so no administrator rights are needed.
; build-windows.sh gives the version: makensis -DV=1.2.0
!ifndef V
  !error "Give the version: makensis -DV=1.2.0 installer.nsi"
!endif
Unicode true
SetCompressor /SOLID lzma
!include MUI2.nsh
!include LogicLib.nsh
!include FileFunc.nsh
; /UPDATE: started by EMBER DESKTOP itself, which is about to close
Var update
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
VIProductVersion "${V}.0"
VIAddVersionKey "ProductName" "EMBER DESKTOP"
VIAddVersionKey "FileDescription" "EMBER DESKTOP installer"
VIAddVersionKey "FileVersion" "${V}"
VIAddVersionKey "LegalCopyright" "GPL"
Function .onInit
  StrCpy $update 0
  ${GetParameters} $0
  ClearErrors
  ${GetOptions} $0 "/UPDATE" $1
  ${IfNot} ${Errors}
    StrCpy $update 1
    Return
  ${EndIf}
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
  StrCpy $2 0
  IfFileExists "$INSTDIR\EMBER DESKTOP.exe" 0 free
  again:
  ClearErrors
  FileOpen $1 "$INSTDIR\EMBER DESKTOP.exe" a
  IfErrors 0 closed
  ${If} $update == 1
  ${AndIf} $2 < 120
    IntOp $2 $2 + 1
    Sleep 500
    Goto again
  ${EndIf}
  MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "EMBER DESKTOP is open. Close it first." /SD IDCANCEL IDRETRY again
  Abort
  closed:
  FileClose $1
  free:
FunctionEnd
Section
  Call busy
  ; everything is unpacked beside the old version first, so a full disk cannot leave half a program
  RMDir /r "$INSTDIR\new"
  RMDir /r "$INSTDIR\old"
  ClearErrors
  SetOutPath "$INSTDIR\new"
  File "out/app/EMBER DESKTOP.exe"
  File "out/app/WebView2Loader.dll"
  File /r "out/app/resources"
  SetOutPath "$INSTDIR"
  ${If} ${Errors}
    RMDir /r "$INSTDIR\new"
    MessageBox MB_OK|MB_ICONSTOP "EMBER DESKTOP could not be unpacked. Is the disk full? Nothing was changed." /SD IDOK
    Abort
  ${EndIf}
  CreateDirectory "$INSTDIR\old"
  ${If} ${FileExists} "$INSTDIR\resources\*.*"
    Rename "$INSTDIR\resources" "$INSTDIR\old\resources"
  ${EndIf}
  ${If} ${FileExists} "$INSTDIR\WebView2Loader.dll"
    Rename "$INSTDIR\WebView2Loader.dll" "$INSTDIR\old\WebView2Loader.dll"
  ${EndIf}
  ${If} ${FileExists} "$INSTDIR\EMBER DESKTOP.exe"
    Rename "$INSTDIR\EMBER DESKTOP.exe" "$INSTDIR\old\EMBER DESKTOP.exe"
  ${EndIf}
  ; asking for the error flag clears it, so the answer is kept in $3
  StrCpy $3 0
  ${If} ${Errors}
    StrCpy $3 1
  ${EndIf}
  ${If} $3 == 0
    Rename "$INSTDIR\new\resources" "$INSTDIR\resources"
    Rename "$INSTDIR\new\WebView2Loader.dll" "$INSTDIR\WebView2Loader.dll"
    Rename "$INSTDIR\new\EMBER DESKTOP.exe" "$INSTDIR\EMBER DESKTOP.exe"
    ${If} ${Errors}
      StrCpy $3 1
    ${EndIf}
  ${EndIf}
  ; the old version is only thrown away when the new one is really there
  ${IfNot} ${FileExists} "$INSTDIR\EMBER DESKTOP.exe"
  ${OrIfNot} ${FileExists} "$INSTDIR\WebView2Loader.dll"
  ${OrIfNot} ${FileExists} "$INSTDIR\resources\ffmpeg\ffmpeg.exe"
    StrCpy $3 1
  ${EndIf}
  ${If} $3 == 1
    ; put back what was moved away
    ${If} ${FileExists} "$INSTDIR\old\resources\*.*"
      RMDir /r "$INSTDIR\resources"
      Rename "$INSTDIR\old\resources" "$INSTDIR\resources"
    ${EndIf}
    ${If} ${FileExists} "$INSTDIR\old\WebView2Loader.dll"
      Delete "$INSTDIR\WebView2Loader.dll"
      Rename "$INSTDIR\old\WebView2Loader.dll" "$INSTDIR\WebView2Loader.dll"
    ${EndIf}
    ${If} ${FileExists} "$INSTDIR\old\EMBER DESKTOP.exe"
      Delete "$INSTDIR\EMBER DESKTOP.exe"
      Rename "$INSTDIR\old\EMBER DESKTOP.exe" "$INSTDIR\EMBER DESKTOP.exe"
    ${EndIf}
    RMDir /r "$INSTDIR\new"
    RMDir "$INSTDIR\old"
    MessageBox MB_OK|MB_ICONSTOP "The files of EMBER DESKTOP could not be replaced. The old version was put back." /SD IDOK
    Abort
  ${EndIf}
  RMDir /r "$INSTDIR\new"
  ; a virus scanner may still be reading the old files for a moment. What is left goes at the next update
  ${For} $4 1 20
    RMDir /r "$INSTDIR\old"
    ${IfNot} ${FileExists} "$INSTDIR\old\*.*"
      ${Break}
    ${EndIf}
    Sleep 250
  ${Next}
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$SMPROGRAMS\EMBER DESKTOP.lnk" "$INSTDIR\EMBER DESKTOP.exe"
  ; an update does not bring back a desktop icon that was thrown away
  ${If} $update == 0
    CreateShortcut "$DESKTOP\EMBER DESKTOP.lnk" "$INSTDIR\EMBER DESKTOP.exe"
  ${EndIf}
  WriteRegStr HKCU "Software\EMBER DESKTOP" "folder" "$INSTDIR"
  WriteRegStr HKCU "${UN}" "DisplayName" "EMBER DESKTOP"
  WriteRegStr HKCU "${UN}" "DisplayVersion" "${V}"
  WriteRegStr HKCU "${UN}" "Publisher" "EMBER"
  WriteRegStr HKCU "${UN}" "DisplayIcon" "$INSTDIR\EMBER DESKTOP.exe"
  WriteRegStr HKCU "${UN}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${UN}" "NoModify" 1
  WriteRegDWORD HKCU "${UN}" "NoRepair" 1
SectionEnd
; after an update the program comes back by itself: the new one, or the old one if it could not be replaced
Function again
  ${If} $update == 1
  ${AndIf} ${FileExists} "$INSTDIR\EMBER DESKTOP.exe"
    Exec '"$INSTDIR\EMBER DESKTOP.exe"'
  ${EndIf}
FunctionEnd
Function .onInstSuccess
  Call again
FunctionEnd
Function .onInstFailed
  Call again
FunctionEnd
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
