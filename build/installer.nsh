!macro customInit
  ReadRegStr $R0 HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_APP_KEY}" "UninstallString"
  StrCmp $R0 "" done
    MessageBox MB_YESNOCANCEL|MB_ICONQUESTION "The Bar of Scrolling is already installed on this PC.$\n$\nYes = Repair / Update (keeps your saved profiles & OBS setup)$\nNo = Uninstall existing version$\nCancel = Exit installer" IDYES done IDNO uninstall_existing
    Quit
  uninstall_existing:
    ExecWait '$R0'
    Quit
  done:
!macroend
