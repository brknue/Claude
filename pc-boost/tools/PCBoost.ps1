# PC Boost - safe, reversible tune-up for a new Windows 11 gaming PC
# Built for: Ryzen 5 5600 | Gigabyte A520M H | 16 GB DDR4-3200 | Radeon RX 7600 | Kingston NV3 | 27" FHD monitor
# Works on any Windows 10/11 PC. Does NOT touch Windows' look (animations, transparency, themes stay as they are).
#
# Run it with START.bat (asks for admin rights). UNDO.bat puts every change back.

param([ValidateSet('menu', 'boost', 'check', 'undo')][string]$Mode = 'menu')

$ErrorActionPreference = 'Continue'
$Host.UI.RawUI.WindowTitle = 'CRB optimization'

# ---------------------------------------------------------------- paths
$DataDir    = Join-Path $env:ProgramData 'PCBoost'          # survives unplugging the USB stick
$BackupFile = Join-Path $DataDir 'backup.json'
$UsbDir     = Split-Path -Parent $PSScriptRoot               # the folder START.bat is in
$Stamp      = Get-Date -Format 'yyyy-MM-dd_HH-mm'
New-Item -ItemType Directory -Force -Path $DataDir | Out-Null

$script:Report = New-Object System.Collections.Generic.List[string]
$script:Todo   = New-Object System.Collections.Generic.List[string]
$script:Changes = New-Object System.Collections.Generic.List[string]

# ---------------------------------------------------------------- output helpers
function Say([string]$text, [string]$color = 'Gray') {
    Write-Host $text -ForegroundColor $color
    $script:Report.Add($text)
}
function Head([string]$text) { Say ''; Say ("== " + $text + " ") 'Cyan' }
function Good([string]$text) { Say ("  [OK]   " + $text) 'Green' }
function Done([string]$text, [string]$short = '') {
    Say ("  [DONE] " + $text) 'Green'
    $script:Changes.Add($(if ($short) { $short } else { $text }))
}
function Warn([string]$text) { Say ("  [!]    " + $text) 'Yellow' }
function Info([string]$text) { Say ("         " + $text) 'Gray' }
function AddTodo([string]$text) { $script:Todo.Add($text) }

function Ask([string]$question, [bool]$defaultYes = $true) {
    $hint = if ($defaultYes) { '[Y/n]' } else { '[y/N]' }
    $a = Read-Host ("  " + $question + " " + $hint)
    if ([string]::IsNullOrWhiteSpace($a)) { return $defaultYes }
    return $a.Trim().ToLower().StartsWith('y') -or $a.Trim().ToLower().StartsWith('j')
}

# ---------------------------------------------------------------- backup (for UNDO)
function Load-Backup {
    if (Test-Path $BackupFile) {
        try {
            $raw = Get-Content $BackupFile -Raw | ConvertFrom-Json
            $list = New-Object System.Collections.ArrayList
            foreach ($r in @($raw.Registry)) { if ($r) { [void]$list.Add($r) } }
            return @{ Registry = $list; PowerScheme = $raw.PowerScheme; Display = $raw.Display }
        } catch { }
    }
    return @{ Registry = (New-Object System.Collections.ArrayList); PowerScheme = $null; Display = $null }
}
$script:Backup = Load-Backup
function Save-Backup {
    $obj = [pscustomobject]@{
        Registry    = @($script:Backup.Registry)
        PowerScheme = $script:Backup.PowerScheme
        Display     = $script:Backup.Display
    }
    $obj | ConvertTo-Json -Depth 5 | Set-Content -Path $BackupFile -Encoding UTF8
}

# Sets a registry value and remembers the ORIGINAL value the first time (so UNDO restores the real original).
function Set-Reg([string]$path, [string]$name, $value, [string]$type = 'DWord') {
    $known = $false
    foreach ($r in $script:Backup.Registry) { if ($r.Path -eq $path -and $r.Name -eq $name) { $known = $true } }
    if (-not $known) {
        $old = $null; $existed = $false; $oldType = $type
        if (Test-Path $path) {
            $item = Get-ItemProperty -Path $path -Name $name -ErrorAction SilentlyContinue
            if ($null -ne $item) {
                $existed = $true
                $old = $item.$name
                try { $oldType = (Get-Item $path).GetValueKind($name).ToString() } catch { }
            }
        }
        [void]$script:Backup.Registry.Add([pscustomobject]@{ Path = $path; Name = $name; Existed = $existed; Value = $old; Type = $oldType })
        Save-Backup
    }
    if (-not (Test-Path $path)) { New-Item -Path $path -Force | Out-Null }
    New-ItemProperty -Path $path -Name $name -Value $value -PropertyType $type -Force | Out-Null
}

# ---------------------------------------------------------------- display (refresh rate) via Win32
$displayCode = @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
public static class PCBoostDisplay {
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    public struct DEVMODE {
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string dmDeviceName;
        public short dmSpecVersion; public short dmDriverVersion; public short dmSize; public short dmDriverExtra;
        public int dmFields;
        public int dmPositionX; public int dmPositionY; public int dmDisplayOrientation; public int dmDisplayFixedOutput;
        public short dmColor; public short dmDuplex; public short dmYResolution; public short dmTTOption; public short dmCollate;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string dmFormName;
        public short dmLogPixels;
        public int dmBitsPerPel; public int dmPelsWidth; public int dmPelsHeight; public int dmDisplayFlags; public int dmDisplayFrequency;
        public int dmICMMethod; public int dmICMIntent; public int dmMediaType; public int dmDitherType;
        public int dmReserved1; public int dmReserved2; public int dmPanningWidth; public int dmPanningHeight;
    }
    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    static extern bool EnumDisplaySettings(string dev, int mode, ref DEVMODE dm);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    static extern int ChangeDisplaySettingsEx(string dev, ref DEVMODE dm, IntPtr hwnd, int flags, IntPtr lParam);
    [DllImport("user32.dll", CharSet = CharSet.Unicode, EntryPoint = "ChangeDisplaySettingsEx")]
    static extern int ResetDisplaySettingsEx(string dev, IntPtr dm, IntPtr hwnd, int flags, IntPtr lParam);

    static DEVMODE NewMode() { DEVMODE d = new DEVMODE(); d.dmSize = (short)Marshal.SizeOf(typeof(DEVMODE)); return d; }

    public static int[] Current() {   // width, height, bits, hz
        DEVMODE d = NewMode();
        if (!EnumDisplaySettings(null, -1, ref d)) return null;
        return new int[] { d.dmPelsWidth, d.dmPelsHeight, d.dmBitsPerPel, d.dmDisplayFrequency };
    }
    // Highest refresh rate the driver offers at the CURRENT resolution and colour depth (never changes resolution).
    public static int BestHz() {
        int[] cur = Current(); if (cur == null) return 0;
        int best = cur[3];
        DEVMODE d = NewMode();
        for (int i = 0; EnumDisplaySettings(null, i, ref d); i++) {
            if (d.dmPelsWidth == cur[0] && d.dmPelsHeight == cur[1] && d.dmBitsPerPel == cur[2]
                && (d.dmDisplayFlags & 2) == 0 && d.dmDisplayFrequency > best && d.dmDisplayFrequency < 1000)
                best = d.dmDisplayFrequency;
            d = NewMode();
        }
        return best;
    }
    // flags: 2 = test only, 0 = apply for now, 1 = apply and save
    public static int SetHz(int hz, int flags) {
        DEVMODE d = NewMode();
        if (!EnumDisplaySettings(null, -1, ref d)) return -99;
        d.dmDisplayFrequency = hz;
        d.dmFields = 0x400000 | 0x80000 | 0x100000 | 0x40000;
        return ChangeDisplaySettingsEx(null, ref d, IntPtr.Zero, flags, IntPtr.Zero);
    }
    public static int RevertToSaved() { return ResetDisplaySettingsEx(null, IntPtr.Zero, IntPtr.Zero, 0, IntPtr.Zero); }
}
'@
try { Add-Type -TypeDefinition $displayCode -ErrorAction Stop } catch { }

# Waits for a key; returns $true only if the user pressed Y within $seconds.
function Confirm-Timed([int]$seconds) {
    try { while ([Console]::KeyAvailable) { [void][Console]::ReadKey($true) } } catch { }
    $end = (Get-Date).AddSeconds($seconds)
    while ((Get-Date) -lt $end) {
        $left = [int][math]::Ceiling(($end - (Get-Date)).TotalSeconds)
        Write-Host ("`r  Does the picture look good? Press Y to keep it ({0,2}s, otherwise it switches back) " -f $left) -NoNewline -ForegroundColor Yellow
        try {
            if ([Console]::KeyAvailable) {
                $k = [Console]::ReadKey($true)
                Write-Host ''
                return ($k.Key -eq 'Y' -or $k.Key -eq 'J')
            }
        } catch { }
        Start-Sleep -Milliseconds 200
    }
    Write-Host ''
    return $false
}

# ---------------------------------------------------------------- facts about this PC
function Get-Installed([string]$pattern) {
    $keys = 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*',
            'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*'
    Get-ItemProperty $keys -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName -like $pattern } | Select-Object -First 1
}

# =====================================================================================
#  CHECKS (read only)
# =====================================================================================
function Check-System {
    Head 'Your PC'
    $cpu = Get-CimInstance Win32_Processor | Select-Object -First 1
    $os  = Get-CimInstance Win32_OperatingSystem
    $gpu = Get-CimInstance Win32_VideoController | Where-Object { $_.Name -notlike '*Mirror*' }
    Info ("CPU:     " + $cpu.Name.Trim())
    foreach ($g in $gpu) { Info ("GPU:     " + $g.Name + "  (driver " + $g.DriverVersion + ")") }
    Info ("Windows: " + $os.Caption + " build " + $os.BuildNumber)
}

function Check-Ram {
    Head 'Memory (RAM)'
    $sticks = @(Get-CimInstance Win32_PhysicalMemory)
    $totalGB = [math]::Round((($sticks | Measure-Object Capacity -Sum).Sum) / 1GB)
    $speed = ($sticks | Measure-Object ConfiguredClockSpeed -Minimum).Minimum
    $rated = ($sticks | Measure-Object Speed -Maximum).Maximum
    Info ("{0} GB in {1} stick(s), running at {2} MT/s (stick rating {3})" -f $totalGB, $sticks.Count, $speed, $rated)

    if ($sticks.Count -eq 1) {
        Warn 'Only ONE RAM stick = single channel. The Ryzen 5 5600 loses a lot of speed this way'
        Info '(often 10-25% fewer FPS in games). This is the biggest possible upgrade for this PC:'
        AddTodo 'RAM is single channel (1 stick). Ask the shop / buy a 2nd identical stick (same size, DDR4-3200) so it runs dual channel. Biggest single upgrade for this PC.'
    } else {
        Good 'Dual channel (2 sticks) - good.'
    }

    if ($speed -and $speed -lt 3000) {
        Warn ("RAM runs at only {0} MT/s instead of 3200. The memory profile (XMP/EXPO) is OFF in the BIOS." -f $speed)
        AddTodo 'Turn on the RAM profile in the BIOS: restart, press DEL repeatedly -> "Tweaker" tab -> "Extreme Memory Profile (X.M.P.)" -> Profile1 -> F10 (Save & Exit). RAM then runs at 3200 instead of 2133/2400. Ryzen loves fast RAM: often +10% FPS.'
    } elseif ($speed) {
        Good ("RAM runs at full speed ({0} MT/s)." -f $speed)
    }
}

function Check-Gpu {
    Head 'Graphics driver'
    $gpus = @(Get-CimInstance Win32_VideoController)
    $amd = $gpus | Where-Object { $_.Name -like '*Radeon*' -or $_.Name -like '*AMD*' } | Select-Object -First 1
    $basic = $gpus | Where-Object { $_.Name -like '*Basic Display*' -or $_.Name -like '*Standard VGA*' }
    $adrenalin = Get-Installed 'AMD Software*'
    if ($basic -and -not $amd) {
        Warn 'NO real graphics driver installed (Windows "Basic Display Adapter"). Games will run terribly.'
        AddTodo 'Install the AMD graphics driver "AMD Software: Adrenalin Edition" from amd.com/support (choose Radeon RX 7600). Then run PC Boost again.'
        return $false
    }
    if ($amd) {
        $date = $null
        try { $date = $amd.DriverDate } catch { }
        Info ("Driver " + $amd.DriverVersion + $(if ($date) { "  from " + $date.ToString('yyyy-MM-dd') } else { '' }))
        if ($date -and $date -lt (Get-Date).AddMonths(-6)) {
            Warn 'Graphics driver is older than 6 months. New drivers often give more FPS in new games.'
            AddTodo 'Update the AMD graphics driver: open "AMD Software: Adrenalin Edition" -> Check for updates (or amd.com/support).'
        } else { Good 'Graphics driver is recent.' }
        if (-not $adrenalin) {
            Warn 'The AMD Software (Adrenalin) app is missing - you only have a bare driver.'
            AddTodo 'Install "AMD Software: Adrenalin Edition" from amd.com/support for driver updates, FSR, Anti-Lag and Smart Access Memory status.'
        }
    }
    $chipset = Get-Installed 'AMD Chipset Software*'
    if ($chipset) { Good ("AMD chipset driver installed (" + $chipset.DisplayVersion + ").") }
    else {
        Warn 'AMD chipset driver not found. It helps the Ryzen CPU boost and save power correctly.'
        AddTodo 'Install the "AMD Chipset Driver" from amd.com/support (Chipsets -> AMD Socket AM4 -> A520).'
    }
    return $true
}

function Check-Disk {
    Head 'SSD'
    $c = Get-Volume -DriveLetter C -ErrorAction SilentlyContinue
    if ($c) {
        $freePct = [math]::Round(100 * $c.SizeRemaining / $c.Size)
        Info ("C: {0} GB free of {1} GB ({2}%)" -f [math]::Round($c.SizeRemaining / 1GB), [math]::Round($c.Size / 1GB), $freePct)
        if ($freePct -lt 15) {
            Warn 'Less than 15% free. SSDs get slower when nearly full.'
            AddTodo 'Free up space on C: (uninstall games you do not play). Keep at least 15% free.'
        } else { Good 'Enough free space.' }
    }
    foreach ($d in Get-PhysicalDisk -ErrorAction SilentlyContinue) {
        $wear = $null
        try { $wear = ($d | Get-StorageReliabilityCounter -ErrorAction Stop).Wear } catch { }
        $line = "{0} ({1}, {2}) health: {3}" -f $d.FriendlyName, $d.BusType, $d.MediaType, $d.HealthStatus
        if ($null -ne $wear) { $line += ", wear $wear%" }
        if ($d.HealthStatus -eq 'Healthy') { Good $line } else { Warn $line; AddTodo ("Disk '" + $d.FriendlyName + "' does not report Healthy. Contact the shop (3 years warranty).") }
    }
}

function Check-Startup {
    Head 'Programs that start with Windows'
    $items = @(Get-CimInstance Win32_StartupCommand -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Name -Unique)
    if ($items.Count -eq 0) { Good 'None found.'; return }
    foreach ($i in $items) { Info ("- " + $i) }
    if ($items.Count -gt 8) {
        Warn ("{0} programs start with Windows. That slows down booting." -f $items.Count)
        AddTodo 'Turn off autostart apps you do not need: Ctrl+Shift+Esc -> "Startup apps" -> right click -> Disable. (Leave AMD and audio/driver entries on.)'
    } else { Good 'Not too many - fine.' }
}

function Check-Security {
    Head 'Memory Integrity (Core Isolation)'
    $hvci = Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\DeviceGuard\Scenarios\HypervisorEnforcedCodeIntegrity' -Name Enabled -ErrorAction SilentlyContinue
    if ($hvci -and $hvci.Enabled -eq 1) {
        Info 'ON. It protects against some malware but costs about 3-8% FPS in games.'
        Info 'PC Boost leaves it ON (security first). You can switch it off yourself:'
        Info 'Settings -> Privacy & security -> Windows Security -> Device security -> Core isolation.'
    } else { Good 'Off - no performance cost.' }
}

# =====================================================================================
#  CHANGES (all reversible with UNDO.bat)
# =====================================================================================
function New-RestorePoint {
    Head 'Safety net: Windows restore point'
    try {
        Enable-ComputerRestore -Drive "$env:SystemDrive\" -ErrorAction Stop
        # Windows allows only one restore point per 24 h by default; allow it now.
        Set-Reg 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\SystemRestore' 'SystemRestorePointCreationFrequency' 0
        Checkpoint-Computer -Description 'Before PC Boost' -RestorePointType MODIFY_SETTINGS -ErrorAction Stop
        Done 'Restore point "Before PC Boost" created.' 'Safety restore point made'
        return $true
    } catch {
        Warn ('Could not create a restore point: ' + $_.Exception.Message)
        return (Ask 'Continue anyway? (UNDO.bat still works without it)' $false)
    }
}

function Boost-RefreshRate {
    Head 'Monitor refresh rate (smoothness)'
    $cur = $null
    try { $cur = [PCBoostDisplay]::Current() } catch { }
    if (-not $cur) { Warn 'Could not read the display settings.'; return }
    $best = [PCBoostDisplay]::BestHz()
    Info ("Screen: {0}x{1} at {2} Hz. Highest your monitor offers at this resolution: {3} Hz." -f $cur[0], $cur[1], $cur[3], $best)
    if ($best -le $cur[3]) {
        if ($cur[3] -le 60) { Info 'Your monitor seems to be a 60 Hz model (or the cable/driver limits it).' }
        Good 'Already on the highest refresh rate.'
        return
    }
    Warn ("Windows is using {0} Hz although the monitor can do {1} Hz. Everything (mouse, scrolling, games) gets smoother at {1} Hz." -f $cur[3], $best)
    if (-not (Ask ("Switch to {0} Hz now? (resolution stays the same)" -f $best))) { return }
    if ([PCBoostDisplay]::SetHz($best, 2) -ne 0) { Warn 'The driver refused this mode - nothing changed.'; return }
    if ($null -eq $script:Backup.Display) { $script:Backup.Display = $cur[3]; Save-Backup }
    $r = [PCBoostDisplay]::SetHz($best, 0)
    if ($r -ne 0) { Warn ("Switch failed (code {0}) - nothing changed." -f $r); return }
    if (Confirm-Timed 15) {
        [void][PCBoostDisplay]::SetHz($best, 1)
        Done ("Monitor now runs at {0} Hz." -f $best) ("Monitor: {0} Hz -> {1} Hz" -f $cur[3], $best)
    } else {
        [void][PCBoostDisplay]::RevertToSaved()
        Info ("Switched back to {0} Hz. Nothing changed." -f $cur[3])
    }
}

function Boost-Power {
    Head 'Power plan'
    $active = (powercfg /getactivescheme) -join ' '
    $guid = [regex]::Match($active, '[0-9a-fA-F-]{36}').Value
    $high = '8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c'
    if ($guid -eq $high) { Good 'Already on "High performance".'; return }
    if ($null -eq $script:Backup.PowerScheme) { $script:Backup.PowerScheme = $guid; Save-Backup }
    powercfg /setactive $high 2>$null | Out-Null
    if ($LASTEXITCODE -ne 0) {
        powercfg /duplicatescheme $high $high 2>$null | Out-Null
        powercfg /setactive $high 2>$null | Out-Null
    }
    if ($LASTEXITCODE -eq 0) { Done '"High performance" power plan active: CPU reacts faster, no more lag spikes from power saving.' 'Power plan: High performance' }
    else { Warn 'Could not switch the power plan.' }
    # Never let the PCIe link (graphics card, NVMe) or USB go to sleep while the PC is on.
    powercfg /setacvalueindex $high SUB_PCIEXPRESS ASPM 0 2>$null | Out-Null
    powercfg /setacvalueindex $high 2a737441-1930-4402-8d77-b2bebba308a3 48e6b7a6-50f5-4782-a5d4-53bb8f07e226 0 2>$null | Out-Null
    powercfg /setactive $high 2>$null | Out-Null
}

function Boost-Gaming {
    Head 'Gaming settings'
    # Game Mode: Windows gives the game priority and pauses updates while you play.
    Set-Reg 'HKCU:\Software\Microsoft\GameBar' 'AutoGameModeEnabled' 1
    Set-Reg 'HKCU:\Software\Microsoft\GameBar' 'AllowAutoGameMode' 1
    Done 'Game Mode on.' 'Game Mode: on'

    # Hardware-accelerated GPU scheduling: supported by the RX 7600, lowers input lag a little.
    Set-Reg 'HKLM:\SYSTEM\CurrentControlSet\Control\GraphicsDrivers' 'HwSchMode' 2
    Done 'Hardware-accelerated GPU scheduling on (active after restart).' 'GPU scheduling: on'

    # Xbox background recording ("Record what happened") constantly records the screen in games.
    Set-Reg 'HKCU:\System\GameConfigStore' 'GameDVR_Enabled' 0
    Set-Reg 'HKCU:\Software\Microsoft\Windows\CurrentVersion\GameDVR' 'AppCaptureEnabled' 0
    Done 'Xbox background recording off (the Xbox Game Bar itself still works: Win+G).' 'Xbox background recording: off'

    # Windowed games get the same low-latency path as fullscreen games.
    $dx = 'HKCU:\Software\Microsoft\DirectX\UserGpuPreferences'
    $cur = (Get-ItemProperty $dx -Name DirectXUserGlobalSettings -ErrorAction SilentlyContinue).DirectXUserGlobalSettings
    if (-not $cur) { $cur = '' }
    if ($cur -notmatch 'SwapEffectUpgradeEnable=1') {
        $new = (($cur -replace 'SwapEffectUpgradeEnable=\d;?', '') + 'SwapEffectUpgradeEnable=1;')
        Set-Reg $dx 'DirectXUserGlobalSettings' $new 'String'
    }
    Done 'Optimizations for windowed games on.' 'Windowed-game optimizations: on'

    # Scheduler: give games more CPU time and priority, less to background tasks.
    $mm = 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Multimedia\SystemProfile'
    Set-Reg $mm 'SystemResponsiveness' 10
    Set-Reg "$mm\Tasks\Games" 'GPU Priority' 8
    Set-Reg "$mm\Tasks\Games" 'Priority' 6
    Set-Reg "$mm\Tasks\Games" 'Scheduling Category' 'High' 'String'
    Done 'Games get higher CPU and GPU priority.' 'Games: higher priority'
}

function Boost-Quiet {
    Head 'Less background noise'
    # Delivery Optimization: stops your PC from uploading Windows updates to strangers on the internet.
    Set-Reg 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\DeliveryOptimization' 'DODownloadMode' 0
    Done 'Windows no longer uploads updates to other PCs (saves internet + disk use).' 'Update sharing with other PCs: off'
    # Ads, "suggestions" and auto-installed promo apps.
    $cdm = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\ContentDeliveryManager'
    foreach ($n in 'SilentInstalledAppsEnabled', 'SubscribedContent-338388Enabled', 'SubscribedContent-338389Enabled',
                   'SubscribedContent-353694Enabled', 'SubscribedContent-353696Enabled', 'SystemPaneSuggestionsEnabled') {
        Set-Reg $cdm $n 0
    }
    Done 'No more auto-installed promo apps and tips/ads in Start and Settings.' 'Ads and promo apps: off'
    # Faster shutdown/app response when an app hangs.
    Set-Reg 'HKCU:\Control Panel\Desktop' 'MenuShowDelay' '100' 'String'
    Done 'Menus open faster (no visual change).' 'Menus: open faster'
}

function Boost-Clean {
    Head 'Cleanup'
    $before = 0; $paths = @($env:TEMP, "$env:SystemRoot\Temp")
    foreach ($p in $paths) {
        Get-ChildItem $p -Recurse -Force -ErrorAction SilentlyContinue |
            Where-Object { -not $_.PSIsContainer -and $_.LastWriteTime -lt (Get-Date).AddDays(-1) } |
            ForEach-Object { $before += $_.Length; Remove-Item $_.FullName -Force -ErrorAction SilentlyContinue }
    }
    Done ("Temporary files removed ({0} MB)." -f [math]::Round($before / 1MB)) ("Temp files deleted: {0} MB" -f [math]::Round($before / 1MB))
    try {
        Optimize-Volume -DriveLetter C -ReTrim -ErrorAction Stop | Out-Null
        Done 'SSD TRIM done (keeps the NVMe fast).' 'SSD: TRIM done'
    } catch { Info 'TRIM skipped (Windows does it weekly anyway).' }
}

# =====================================================================================
#  UNDO
# =====================================================================================
function Run-Undo {
    Head 'UNDO: putting everything back'
    if (-not (Test-Path $BackupFile)) { Good 'Nothing to undo - PC Boost has not changed this PC.'; return }
    foreach ($r in @($script:Backup.Registry)) {
        try {
            if ($r.Existed) {
                if (-not (Test-Path $r.Path)) { New-Item -Path $r.Path -Force | Out-Null }
                New-ItemProperty -Path $r.Path -Name $r.Name -Value $r.Value -PropertyType $r.Type -Force | Out-Null
            } else {
                Remove-ItemProperty -Path $r.Path -Name $r.Name -ErrorAction SilentlyContinue
            }
        } catch { Warn ("Could not restore " + $r.Path + "\" + $r.Name) }
    }
    Done ("{0} settings restored." -f @($script:Backup.Registry).Count)
    if ($script:Backup.PowerScheme) {
        powercfg /setactive $script:Backup.PowerScheme 2>$null | Out-Null
        Done 'Previous power plan restored.'
    }
    if ($script:Backup.Display) {
        $r = [PCBoostDisplay]::SetHz([int]$script:Backup.Display, 1)
        if ($r -eq 0) { Done ("Monitor back to {0} Hz." -f $script:Backup.Display) }
    }
    Move-Item $BackupFile (Join-Path $DataDir ("backup_undone_" + $Stamp + ".json")) -Force
    Info 'Restart the PC to finish. (A Windows restore point "Before PC Boost" also exists if you ever need it.)'
}

# =====================================================================================
#  REPORT
# =====================================================================================
function Finish([bool]$changed) {
    if ($script:Changes.Count -gt 0) {
        Head 'What PC Boost changed'
        foreach ($c in $script:Changes) { Say ("  + " + $c) 'Green' }
    } elseif ($changed) {
        Head 'What PC Boost changed'
        Say '  Nothing - everything was already set up well.' 'Green'
    }
    Head 'What YOU should still do'
    $always = @(
        'BIOS (DEL at startup): "Settings" -> "IO Ports" -> Above 4G Decoding = Enabled and Re-Size BAR Support = Auto. This turns on Smart Access Memory: +2-10% FPS with RX 7600 + Ryzen. (Only if the BIOS shows CSM Support = Disabled, which is normal for Windows 11.)',
        'Run Windows Update until nothing is left: Settings -> Windows Update -> Check for updates (also "Advanced options -> Optional updates").',
        'In games: use the monitor''s refresh rate as FPS cap, turn on AMD FSR (Quality) in heavy games, and AMD Anti-Lag in AMD Software -> Gaming -> Graphics. Turn FreeSync ON in AMD Software -> Display (and in the monitor menu if it has it).'
    )
    $n = 1
    foreach ($t in @($script:Todo) + $always) { Say ("  {0}. {1}" -f $n, $t) 'White'; $n++ }
    if ($changed) {
        Say ''
        Say '  Restart the PC now so every change takes effect.' 'Green'
        Say '  Changed your mind? Run UNDO.bat from the stick - it puts everything back.' 'Gray'
    }
    $name = "PC-Boost-report_$Stamp.txt"
    $saved = $null
    foreach ($dir in @($UsbDir, $DataDir)) {
        try { $script:Report | Set-Content -Path (Join-Path $dir $name) -Encoding UTF8 -ErrorAction Stop; $saved = Join-Path $dir $name; break } catch { }
    }
    if ($saved) { Say ''; Say ("  Report saved: " + $saved) 'DarkGray' }
}

# =====================================================================================
#  MAIN
# =====================================================================================
Clear-Host
Write-Host ''
# Big 'CRB' title. '#' is drawn as a solid block so this file stays plain ASCII.
$block = [string][char]0x2588
$logo = @(
    ' ######  #######  ####### ',
    '##       ##    ## ##    ##',
    '##       #######  ####### ',
    '##       ##   ##  ##    ##',
    ' ######  ##    ## ####### '
)
$colors = 'Cyan', 'Cyan', 'Blue', 'Magenta', 'Magenta'
for ($i = 0; $i -lt $logo.Count; $i++) { Write-Host ('      ' + $logo[$i].Replace('#', $block)) -ForegroundColor $colors[$i] }
Write-Host ''
Write-Host '       o p t i m i z a t i o n' -ForegroundColor White
Write-Host ''
Write-Host '  Safe tune-up for your gaming PC. Every change can be undone with UNDO.bat.' -ForegroundColor Gray
Write-Host '  Windows keeps its look - no visual effects are turned off.' -ForegroundColor Gray

$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) { Write-Host ''; Write-Host '  Please start PC Boost with START.bat (it needs admin rights).' -ForegroundColor Red; return }

if ($Mode -eq 'menu') {
    Write-Host ''
    Write-Host '  1 = Boost my PC (recommended)' -ForegroundColor White
    Write-Host '  2 = Only check, change nothing' -ForegroundColor White
    Write-Host '  3 = Undo everything PC Boost changed' -ForegroundColor White
    Write-Host '  4 = Exit' -ForegroundColor White
    switch ((Read-Host '  Choose 1-4').Trim()) {
        '1' { $Mode = 'boost' }
        '2' { $Mode = 'check' }
        '3' { $Mode = 'undo' }
        default { return }
    }
}

if ($Mode -eq 'undo') { Run-Undo; return }

Check-System
Check-Ram
$hasDriver = Check-Gpu
Check-Disk
Check-Startup
Check-Security

if ($Mode -eq 'check') { Finish $false; return }

Say ''
if (-not (New-RestorePoint)) { Finish $false; return }
if ($hasDriver) { Boost-RefreshRate } else { Head 'Monitor refresh rate'; Info 'Skipped: install the AMD driver first, then run PC Boost again.' }
Boost-Power
Boost-Gaming
Boost-Quiet
Boost-Clean
Finish $true
