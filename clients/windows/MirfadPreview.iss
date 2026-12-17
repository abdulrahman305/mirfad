[Setup]
AppName=MIRFAD Preview
AppVersion=0.1.0
DefaultDirName={localappdata}\Programs\MIRFAD Preview
DefaultGroupName=MIRFAD Preview
UninstallDisplayIcon={app}\Mirfad.exe
PrivilegesRequired=lowest
ArchitecturesAllowed={#AllowedArch}
OutputBaseFilename=Mirfad-Windows-{#TargetRid}-Preview
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
[Files]
Source: "{#PublishDir}\*"; DestDir: "{app}"; Flags: recursesubdirs createallsubdirs ignoreversion
[Icons]
Name: "{group}\MIRFAD Preview"; Filename: "{app}\Mirfad.exe"

