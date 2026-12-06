# CRB optimization (PC Boost) - safe, reversible tune-up for a Windows 10/11 PC.
# A setup wizard asks for your specs (pre-filled with what it detects), then tunes Windows to match them.
# It does NOT touch Windows' look (animations, transparency, themes stay as they are).
#
# Run it with START.bat (asks for admin rights). UNDO.bat puts every change back.

param([ValidateSet('menu', 'boost', 'check', 'undo')][string]$Mode = 'menu')

$ErrorActionPreference = 'Continue'
$Host.UI.RawUI.WindowTitle = 'CRB optimization'

# ---------------------------------------------------------------- paths
$DataDir     = Join-Path $env:ProgramData 'PCBoost'          # survives unplugging the USB stick
$BackupFile  = Join-Path $DataDir 'backup.json'
$ProfileFile = Join-Path $DataDir 'my-specs.json'
$PartsFile   = Join-Path $PSScriptRoot 'parts.txt'
$UsbDir      = Split-Path -Parent $PSScriptRoot               # the folder START.bat is in
$Stamp       = Get-Date -Format 'yyyy-MM-dd_HH-mm'
New-Item -ItemType Directory -Force -Path $DataDir | Out-Null

$script:Report  = New-Object System.Collections.Generic.List[string]
$script:Todo    = New-Object System.Collections.Generic.List[string]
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
function AddTodo([string]$text) { if (-not $script:Todo.Contains($text)) { $script:Todo.Add($text) } }

function Ask([string]$question, [bool]$defaultYes = $true) {
    $hint = if ($defaultYes) { '[Y/n]' } else { '[y/N]' }
    $a = Read-Host ("  " + $question + " " + $hint)
    if ([string]::IsNullOrWhiteSpace($a)) { return $defaultYes }
    $a = $a.Trim().ToLower()
    return ($a.StartsWith('y') -or $a.StartsWith('j'))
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

function Get-Installed([string]$pattern) {
    $keys = 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*',
            'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*'
    Get-ItemProperty $keys -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName -like $pattern } | Select-Object -First 1
}

# =====================================================================================
#  SPECS: parts list, detection, what the specs mean
# =====================================================================================
$script:CpuList = New-Object System.Collections.Generic.List[string]
$script:GpuList = New-Object System.Collections.Generic.List[string]
if (Test-Path $PartsFile) {
    foreach ($line in Get-Content $PartsFile) {
        if ($line -match '^\s*CPU\|(.+)$') { $script:CpuList.Add($Matches[1].Trim()) }
        elseif ($line -match '^\s*GPU\|(.+)$') { $script:GpuList.Add($Matches[1].Trim()) }
    }
}

$RamSizes   = '4 GB', '8 GB', '12 GB', '16 GB', '24 GB', '32 GB', '48 GB', '64 GB', '96 GB', '128 GB'
$RamTypes   = 'DDR3', 'DDR4', 'DDR5'
$RamSpeeds  = '1600', '1866', '2133', '2400', '2666', '2933', '3000', '3200', '3466', '3600', '3733', '4000',
              '4400', '4800', '5200', '5600', '6000', '6400', '6800', '7200', '7600', '8000'
$RamSticks  = '1', '2', '4'
$Storages   = 'NVMe SSD (M.2)', 'SATA SSD', 'Hard drive (HDD)'
$Resolutions = '1920x1080 (Full HD)', '2560x1440 (QHD / 2K)', '3840x2160 (4K)', '2560x1080 (Ultrawide)',
               '3440x1440 (Ultrawide QHD)', '1600x900', '1366x768'
$RefreshRates = '60', '75', '100', '120', '144', '165', '170', '180', '200', '240', '280', '360'

# Part name -> lowercase key without brand words and VRAM, used to recognise the detected part.
function Get-PartKey([string]$name) {
    $k = $name.ToLower() -replace '\(\d+ gb\)', '' -replace '\(r\)|\(tm\)', ' '
    $k = $k -replace '^(amd|intel|nvidia)\s+', '' -replace '^geforce\s+', ''
    return ($k -replace '\s+', ' ').Trim()
}
# Finds the list entry that best matches a name Windows reports (longest key contained in it).
function Find-Part([string]$detected, $list) {
    if (-not $detected) { return $null }
    $d = ' ' + (($detected.ToLower() -replace '\(r\)|\(tm\)', ' ') -replace '\s+', ' ') + ' '
    $best = $null; $bestLen = 0
    foreach ($item in $list) {
        $k = Get-PartKey $item
        if ($k.Length -gt $bestLen -and $d.Contains(' ' + $k + ' ')) { $best = $item; $bestLen = $k.Length }
    }
    return $best
}

function Get-CpuInfo([string]$name) {
    $n = ('' + $name).ToLower()
    $i = @{ Vendor = 'other'; X3DDual = $false; Name = $name }
    if ($n -match 'ryzen|athlon|amd|threadripper') { $i.Vendor = 'amd' }
    elseif ($n -match 'intel|core|pentium|celeron|xeon') { $i.Vendor = 'intel' }
    # Ryzen X3D chips with two core groups need the Balanced power plan to put games on the right cores.
    if ($n -match '(7900|7950|9900|9950)x3d') { $i.X3DDual = $true }
    return $i
}

function Get-GpuInfo([string]$name) {
    $n = ('' + $name).ToLower()
    $i = @{ Vendor = 'other'; Integrated = $false; Modern = $false; ReBar = $false; Vram = 0; Name = $name }
    if ($n -match 'geforce|rtx|gtx|nvidia|quadro') { $i.Vendor = 'nvidia' }
    elseif ($n -match 'radeon|\brx\b|amd') { $i.Vendor = 'amd' }
    elseif ($n -match 'arc|intel|iris|uhd') { $i.Vendor = 'intel' }
    if ($n -match 'integrated|uhd|iris|radeon graphics|vega \d+ graphics|^amd radeon\(tm\) graphics') { $i.Integrated = $true }
    if ($n -match '\((\d+) gb\)' -or $n -match '(\d+) ?gb') { $i.Vram = [int]$Matches[1] }
    # Hardware-accelerated GPU scheduling: GTX 10/16, all RTX, RX 5000 and newer, Intel Arc.
    if ($n -match 'gtx 1[06]\d\d|rtx|rx [5679]\d{3}|\barc\b') { $i.Modern = $true }
    # Resizable BAR / Smart Access Memory: RTX 30+, RX 6000+, Intel Arc.
    if ($n -match 'rtx [3-9]\d{3}|rx [679]\d{3}|\barc\b') { $i.ReBar = $true }
    if ($i.Integrated) { $i.Modern = $false; $i.ReBar = $false }
    return $i
}

function Get-BoardMaker {
    $m = ('' + (Get-CimInstance Win32_BaseBoard -ErrorAction SilentlyContinue).Manufacturer).ToLower()
    if ($m -like '*gigabyte*') { return 'gigabyte' }
    if ($m -like '*asus*')     { return 'asus' }
    if ($m -like '*micro-star*' -or $m -like '*msi*') { return 'msi' }
    if ($m -like '*asrock*')   { return 'asrock' }
    return 'other'
}

# What Windows can see about this PC. Used to pre-fill the wizard.
function Detect-Specs {
    $p = @{}
    $cpuName = (Get-CimInstance Win32_Processor | Select-Object -First 1).Name
    $p.CpuDetected = ('' + $cpuName).Trim()
    $p.Cpu = Find-Part $p.CpuDetected $script:CpuList
    if (-not $p.Cpu) { $p.Cpu = $p.CpuDetected }

    $gpus = @(Get-CimInstance Win32_VideoController | Where-Object { $_.Name -notmatch 'Basic Display|Mirror|Remote|Virtual|Parsec|Standard VGA' })
    $gpu = $gpus | Sort-Object { if ($_.Name -match 'GeForce|Radeon RX|Radeon Pro|Arc') { 0 } else { 1 } } | Select-Object -First 1
    $p.GpuDetected = if ($gpu) { $gpu.Name } else { '' }
    $p.Gpu = Find-Part $p.GpuDetected $script:GpuList
    if (-not $p.Gpu) {
        $gi = Get-GpuInfo $p.GpuDetected
        if ($gi.Integrated -and $gi.Vendor -eq 'amd') { $p.Gpu = 'Integrated graphics - AMD (no graphics card)' }
        elseif ($gi.Integrated -and $gi.Vendor -eq 'intel') { $p.Gpu = 'Integrated graphics - Intel (no graphics card)' }
        else { $p.Gpu = $p.GpuDetected }
    }

    $sticks = @(Get-CimInstance Win32_PhysicalMemory)
    $p.RamGB = [int][math]::Round((($sticks | Measure-Object Capacity -Sum).Sum) / 1GB)
    $p.RamSticks = [math]::Max(1, $sticks.Count)
    $t = ($sticks | Select-Object -First 1).SMBIOSMemoryType
    $p.RamType = switch ($t) { 34 { 'DDR5' } 24 { 'DDR3' } default { 'DDR4' } }
    $p.RamSpeed = 0
    foreach ($s in $sticks) {
        foreach ($v in @($s.Speed, $s.ConfiguredClockSpeed)) { if ($v -and [int]$v -gt $p.RamSpeed) { $p.RamSpeed = [int]$v } }
    }
    if ($p.RamSpeed -eq 0) { $p.RamSpeed = 3200 }

    $p.Storage = 'NVMe SSD (M.2)'
    try {
        $num = (Get-Partition -DriveLetter C -ErrorAction Stop).DiskNumber
        $pd = Get-PhysicalDisk | Where-Object { $_.DeviceId -eq "$num" } | Select-Object -First 1
        if ($pd.MediaType -eq 'HDD') { $p.Storage = 'Hard drive (HDD)' }
        elseif ($pd.BusType -ne 'NVMe') { $p.Storage = 'SATA SSD' }
    } catch { }

    $p.Resolution = '1920x1080 (Full HD)'; $p.Hz = 60
    try {
        $cur = [PCBoostDisplay]::Current()
        if ($cur) {
            $res = "{0}x{1}" -f $cur[0], $cur[1]
            $match = $Resolutions | Where-Object { $_ -like "$res*" } | Select-Object -First 1
            $p.Resolution = if ($match) { $match } else { $res }
            $p.Hz = [PCBoostDisplay]::BestHz()
        }
    } catch { }

    $p.Laptop = [bool](Get-CimInstance Win32_Battery -ErrorAction SilentlyContinue)
    $p.Use = 'gaming'
    return $p
}

function Load-Profile {
    if (Test-Path $ProfileFile) {
        try {
            $j = Get-Content $ProfileFile -Raw | ConvertFrom-Json
            $p = @{}
            foreach ($prop in $j.PSObject.Properties) { $p[$prop.Name] = $prop.Value }
            return $p
        } catch { }
    }
    return $null
}
function Save-Profile($p) {
    try { [pscustomobject]$p | ConvertTo-Json | Set-Content -Path $ProfileFile -Encoding UTF8 } catch { }
}

# Decisions that follow from the specs. Used both for the wizard summary and for the actual work.
function Get-Plan($p) {
    $cpu = Get-CpuInfo $p.Cpu
    $gpu = Get-GpuInfo $p.Gpu
    $d = @{ Cpu = $cpu; Gpu = $gpu }
    $d.Gaming   = ($p.Use -ne 'work')
    $d.Priority = ($p.Use -eq 'gaming')
    $d.Hags     = ($d.Gaming -and $gpu.Modern)
    $d.Power    = if ($p.Laptop) { 'laptop' } elseif ($cpu.X3DDual) { 'balanced' } else { 'high' }
    $d.Trim     = ($p.Storage -notlike '*HDD*')
    $d.Lines = New-Object System.Collections.Generic.List[string]
    $d.Lines.Add('Safety: a Windows restore point first; UNDO.bat can put everything back.')
    $d.Lines.Add(('Monitor: switch to the highest refresh rate it supports (you said {0} Hz), same resolution.' -f $p.Hz))
    switch ($d.Power) {
        'high'     { $d.Lines.Add('Power plan: High performance (desktop PC, no power-saving lag).') }
        'balanced' { $d.Lines.Add('Power plan: Balanced - your ' + $p.Cpu + ' needs it so games use the fast cores.') }
        'laptop'   { $d.Lines.Add('Power plan: unchanged (laptop - protects battery life). You get a tip instead.') }
    }
    if ($d.Gaming) {
        $d.Lines.Add('Game Mode on, Xbox background recording off, windowed-game optimizations on.')
        if ($d.Hags) { $d.Lines.Add('Hardware-accelerated GPU scheduling on (your graphics card supports it).') }
        else { $d.Lines.Add('GPU scheduling: left as is (your graphics does not benefit).') }
        if ($d.Priority) { $d.Lines.Add('Games get higher CPU and GPU priority.') }
        else { $d.Lines.Add('Game priority: left at default so streaming/recording keeps enough power.') }
    } else {
        $d.Lines.Add('Gaming tweaks: skipped (you chose work & everyday).')
    }
    $d.Lines.Add('No ads / promo apps, no uploading updates to other PCs, faster menus.')
    if ($d.Trim) { $d.Lines.Add('Cleanup: temporary files + SSD TRIM.') }
    else { $d.Lines.Add('Cleanup: temporary files (no TRIM - hard drives do not use it).') }
    $d.Lines.Add('Checks: RAM speed vs ' + $p.RamSpeed + ' MT/s, dual channel, ' + $gpu.Vendor.ToUpper() + ' drivers, disk health.')
    return $d
}

function Format-Specs($p) {
    @(
        ('Processor:  ' + $p.Cpu),
        ('Graphics:   ' + $p.Gpu),
        ('Memory:     {0} GB {1}-{2}, {3} stick(s)' -f $p.RamGB, $p.RamType, $p.RamSpeed, $p.RamSticks),
        ('Storage:    ' + $p.Storage),
        ('Monitor:    {0} at {1} Hz' -f $p.Resolution, $p.Hz),
        ('PC type:    ' + $(if ($p.Laptop) { 'Laptop' } else { 'Desktop' })),
        ('Used for:   ' + $(switch ($p.Use) { 'gaming' { 'Gaming' } 'streaming' { 'Gaming + streaming/recording' } default { 'Work, school & everyday' } }))
    )
}

# =====================================================================================
#  SETUP WIZARD (window like an installer)
# =====================================================================================
# Wizard helpers (script level so the window's buttons can always reach them)
function Get-SearchValue($s) {
    $v = $s.List.SelectedItem
    if (-not $v) { return $null }
    $v = [string]$v
    if ($v.StartsWith($s.Prefix)) { $v = $v.Substring($s.Prefix.Length).Trim() }
    return $v
}
function Read-Wizard {
    $w = $script:W; $q = $w.P
    $q.Laptop = $w.RbLap.Checked
    $q.Use = if ($w.RbStream.Checked) { 'streaming' } elseif ($w.RbWork.Checked) { 'work' } else { 'gaming' }
    $c = Get-SearchValue $w.Cpu; if ($c) { $q.Cpu = $c }
    $g = Get-SearchValue $w.Gpu; if ($g) { $q.Gpu = $g }
    $q.RamGB     = [int](([string]$w.RamGB.SelectedItem) -replace '\D', '')
    $q.RamType   = [string]$w.RamType.SelectedItem
    $q.RamSpeed  = [int]([string]$w.RamSpeed.SelectedItem)
    $q.RamSticks = [int]([string]$w.RamStick.SelectedItem)
    $q.Storage   = [string]$w.Storage.SelectedItem
    $q.Resolution = [string]$w.Res.SelectedItem
    $q.Hz        = [int]([string]$w.Hz.SelectedItem)
}
function Show-Page([int]$i) {
    $w = $script:W
    for ($k = 0; $k -lt $w.Pages.Count; $k++) { $w.Pages[$k].Visible = ($k -eq $i) }
    $w.Index = $i
    $w.Step.Text = 'Step {0} of {1}' -f ($i + 1), $w.Pages.Count
    $w.Back.Enabled = ($i -gt 0)
    $w.Next.Text = 'Next >'
    if ($i -eq 2) { $w.Cpu.Box.Focus() | Out-Null }
    if ($i -eq 3) { $w.Gpu.Box.Focus() | Out-Null }
    if ($i -eq $w.Pages.Count - 1) {
        Read-Wizard
        $plan = Get-Plan $w.P
        $lines = @('YOUR SPECS') + (Format-Specs $w.P) + @('', $(if ($w.RbCheck.Checked) { 'WHAT WILL BE CHECKED (nothing is changed)' } else { 'WHAT WILL HAPPEN' }))
        foreach ($x in $plan.Lines) { $lines += ('- ' + $x) }
        $w.Summary.Text = ($lines -join "`r`n")
        $w.Next.Text = $(if ($w.RbCheck.Checked) { 'Check' } else { 'Optimize' })
    }
}

function Show-Wizard($p) {
    Add-Type -AssemblyName System.Windows.Forms, System.Drawing -ErrorAction Stop
    [System.Windows.Forms.Application]::EnableVisualStyles()

    $script:W = @{ OK = $false; Mode = 'boost'; Index = 0; Pages = @(); P = $p }
    $font     = New-Object System.Drawing.Font('Segoe UI', 10)
    $fontBold = New-Object System.Drawing.Font('Segoe UI', 14, [System.Drawing.FontStyle]::Bold)
    $dark     = [System.Drawing.Color]::FromArgb(17, 24, 39)
    $cyan     = [System.Drawing.Color]::FromArgb(34, 211, 238)

    $form = New-Object System.Windows.Forms.Form
    $form.Text = 'CRB optimization - Setup'
    $form.ClientSize = New-Object System.Drawing.Size(720, 540)
    $form.StartPosition = 'CenterScreen'
    $form.FormBorderStyle = 'FixedDialog'
    $form.MaximizeBox = $false
    $form.Font = $font
    $form.BackColor = [System.Drawing.Color]::White
    $form.Add_Shown({ $this.TopMost = $true; $this.Activate(); $this.TopMost = $false })
    $script:W.Form = $form

    # header band
    $head = New-Object System.Windows.Forms.Panel
    $head.SetBounds(0, 0, 720, 90); $head.BackColor = $dark
    $l = New-Object System.Windows.Forms.Label
    $l.Text = 'CRB'; $l.ForeColor = $cyan; $l.Font = New-Object System.Drawing.Font('Segoe UI', 28, [System.Drawing.FontStyle]::Bold)
    $l.SetBounds(22, 2, 200, 56); $head.Controls.Add($l)
    $l = New-Object System.Windows.Forms.Label
    $l.Text = 'o p t i m i z a t i o n'; $l.ForeColor = [System.Drawing.Color]::Silver
    $l.SetBounds(28, 58, 250, 22); $head.Controls.Add($l)
    $step = New-Object System.Windows.Forms.Label
    $step.ForeColor = [System.Drawing.Color]::White; $step.TextAlign = 'MiddleRight'
    $step.SetBounds(300, 30, 396, 30); $head.Controls.Add($step)
    $script:W.Step = $step
    $form.Controls.Add($head)

    # bottom bar
    $line = New-Object System.Windows.Forms.Label
    $line.BorderStyle = 'Fixed3D'; $line.SetBounds(0, 480, 720, 2); $form.Controls.Add($line)
    $back = New-Object System.Windows.Forms.Button; $back.Text = '< Back';   $back.SetBounds(400, 496, 95, 30)
    $next = New-Object System.Windows.Forms.Button; $next.Text = 'Next >';   $next.SetBounds(500, 496, 95, 30)
    $cancel = New-Object System.Windows.Forms.Button; $cancel.Text = 'Cancel'; $cancel.SetBounds(610, 496, 90, 30)
    $form.Controls.AddRange(@($back, $next, $cancel))
    $form.AcceptButton = $next
    $script:W.Back = $back; $script:W.Next = $next

    function New-Page([string]$title, [string]$text) {
        $pg = New-Object System.Windows.Forms.Panel
        $pg.SetBounds(0, 90, 720, 388); $pg.Visible = $false
        $t = New-Object System.Windows.Forms.Label; $t.Text = $title; $t.Font = $fontBold; $t.SetBounds(30, 16, 660, 30); $pg.Controls.Add($t)
        $x = New-Object System.Windows.Forms.Label; $x.Text = $text; $x.SetBounds(32, 50, 650, 42); $x.ForeColor = [System.Drawing.Color]::DimGray; $pg.Controls.Add($x)
        $form.Controls.Add($pg)
        $script:W.Pages += $pg
        return $pg
    }
    function New-Radio($parent, [string]$text, [int]$y, [bool]$checked) {
        $r = New-Object System.Windows.Forms.RadioButton
        $r.Text = $text; $r.SetBounds(20, $y, 600, 26); $r.Checked = $checked
        $parent.Controls.Add($r); return $r
    }
    function New-Group($parent, [string]$text, [int]$y, [int]$h) {
        $g = New-Object System.Windows.Forms.GroupBox
        $g.Text = $text; $g.SetBounds(30, $y, 650, $h); $parent.Controls.Add($g); return $g
    }
    function New-Combo($parent, [string]$label, [int]$y, $items, [string]$value) {
        $lb = New-Object System.Windows.Forms.Label; $lb.Text = $label; $lb.SetBounds(32, ($y + 4), 200, 24); $parent.Controls.Add($lb)
        $c = New-Object System.Windows.Forms.ComboBox
        $c.DropDownStyle = 'DropDownList'; $c.SetBounds(240, $y, 300, 28)
        foreach ($i in $items) { [void]$c.Items.Add($i) }
        if ($value -and -not $c.Items.Contains($value)) { [void]$c.Items.Add($value) }
        if ($value) { $c.SelectedItem = $value } else { $c.SelectedIndex = 0 }
        $parent.Controls.Add($c); return $c
    }
    $typedPrefix = '>> Use what I typed: '
    function New-Search($parent, $items, [string]$value, [string]$detected) {
        $lb = New-Object System.Windows.Forms.Label; $lb.Text = 'Search:'; $lb.SetBounds(32, 104, 60, 24); $parent.Controls.Add($lb)
        $tb = New-Object System.Windows.Forms.TextBox; $tb.SetBounds(95, 101, 585, 26); $parent.Controls.Add($tb)
        $list = New-Object System.Windows.Forms.ListBox; $list.SetBounds(32, 134, 648, 210); $list.IntegralHeight = $false
        $parent.Controls.Add($list)
        $det = New-Object System.Windows.Forms.Label
        $det.Text = $(if ($detected) { 'Detected on this PC: ' + $detected } else { 'Could not detect this part - please choose it.' })
        $det.ForeColor = [System.Drawing.Color]::SeaGreen; $det.SetBounds(32, 352, 648, 24); $parent.Controls.Add($det)
        $all = New-Object System.Collections.Generic.List[string]
        foreach ($i in $items) { $all.Add($i) }
        if ($value -and -not $all.Contains($value)) { $all.Insert(0, $value) }
        $state = @{ List = $list; Items = $all; Prefix = $typedPrefix }
        $tb.Tag = $state
        foreach ($i in $all) { [void]$list.Items.Add($i) }
        if ($value) { $list.SelectedItem = $value }
        $tb.Add_TextChanged({
            $st = $this.Tag
            $q = $this.Text.Trim()
            $words = @($q.ToLower() -split '\s+' | Where-Object { $_ })
            $st.List.BeginUpdate()
            $st.List.Items.Clear()
            foreach ($it in $st.Items) {
                $low = $it.ToLower(); $flat = $low.Replace(' ', '').Replace('-', '')
                $ok = $true
                foreach ($w in $words) { if (-not ($low.Contains($w) -or $flat.Contains($w.Replace('-', '')))) { $ok = $false; break } }
                if ($ok) { [void]$st.List.Items.Add($it) }
            }
            if ($q) { [void]$st.List.Items.Add($st.Prefix + $q) }
            if ($st.List.Items.Count -gt 0) { $st.List.SelectedIndex = 0 }
            $st.List.EndUpdate()
        })
        return @{ Box = $tb; List = $list; Prefix = $typedPrefix }
    }

    # ---- page 1: welcome
    $pg = New-Page 'Welcome' 'This setup tunes Windows for YOUR hardware. On the next pages, check or pick your parts - most are already filled in from what Windows detects.'
    $g = New-Group $pg 'What do you want to do?' 110 140
    $script:W.RbBoost = New-Radio $g 'Optimize my PC (recommended)' 28 $true
    $script:W.RbCheck = New-Radio $g 'Only check my PC, change nothing' 62 $false
    $script:W.RbUndo  = New-Radio $g 'Undo everything CRB optimization changed' 96 $false

    # ---- page 2: PC type + use
    $pg = New-Page 'Your PC' 'Laptops are tuned gently to protect the battery. Your main use decides which tweaks are worth it.'
    $g = New-Group $pg 'Type of PC' 100 95
    $script:W.RbDesk = New-Radio $g 'Desktop PC' 26 (-not $p.Laptop)
    $script:W.RbLap  = New-Radio $g 'Laptop' 56 ([bool]$p.Laptop)
    $g = New-Group $pg 'What do you mainly use it for?' 205 125
    $script:W.RbGame   = New-Radio $g 'Gaming' 26 ($p.Use -eq 'gaming')
    $script:W.RbStream = New-Radio $g 'Gaming + streaming or recording (OBS, Discord streams)' 56 ($p.Use -eq 'streaming')
    $script:W.RbWork   = New-Radio $g 'Work, school and everyday use' 86 ($p.Use -eq 'work')

    # ---- page 3: CPU
    $pg = New-Page 'Processor (CPU)' 'Type a few letters or numbers to search, for example "5600" or "i5-12400". Not in the list? Type the full name and pick the last line.'
    $script:W.Cpu = New-Search $pg $script:CpuList $p.Cpu $p.CpuDetected

    # ---- page 4: GPU
    $pg = New-Page 'Graphics card (GPU)' 'Search, for example "7600" or "4060 ti". No graphics card? Search "integrated".'
    $script:W.Gpu = New-Search $pg $script:GpuList $p.Gpu $p.GpuDetected

    # ---- page 5: memory
    $pg = New-Page 'Memory (RAM)' 'Find these on the shop page or the RAM sticker, e.g. "16GB DDR4 3200MHz". The speed matters: Windows often runs RAM slower than it can go.'
    $script:W.RamGB    = New-Combo $pg 'Total size' 110 $RamSizes ('' + $p.RamGB + ' GB')
    $script:W.RamType  = New-Combo $pg 'Type' 150 $RamTypes ('' + $p.RamType)
    $script:W.RamSpeed = New-Combo $pg 'Speed (MHz / MT/s)' 190 $RamSpeeds ('' + $p.RamSpeed)
    $script:W.RamStick = New-Combo $pg 'Number of sticks' 230 $RamSticks ('' + $p.RamSticks)

    # ---- page 6: storage + monitor
    $pg = New-Page 'Storage and monitor' 'The refresh rate (Hz) is on the monitor box or shop page, e.g. "144Hz". Many PCs are wrongly left on 60 Hz.'
    $script:W.Storage = New-Combo $pg 'Windows drive' 110 $Storages ('' + $p.Storage)
    $script:W.Res     = New-Combo $pg 'Monitor resolution' 150 $Resolutions ('' + $p.Resolution)
    $script:W.Hz      = New-Combo $pg 'Monitor refresh rate (Hz)' 190 $RefreshRates ('' + $p.Hz)

    # ---- page 7: summary
    $pg = New-Page 'Ready' 'Check your specs and what will happen. Press the button below to start.'
    $sum = New-Object System.Windows.Forms.TextBox
    $sum.Multiline = $true; $sum.ReadOnly = $true; $sum.ScrollBars = 'Vertical'; $sum.BackColor = [System.Drawing.Color]::WhiteSmoke
    $sum.Font = New-Object System.Drawing.Font('Consolas', 9.5); $sum.SetBounds(32, 96, 650, 280)
    $pg.Controls.Add($sum)
    $script:W.Summary = $sum

    $back.Add_Click({ Show-Page ($script:W.Index - 1) })
    $cancel.Add_Click({ $script:W.OK = $false; $script:W.Form.Close() })
    $next.Add_Click({
        $w = $script:W
        if ($w.Index -eq 0 -and $w.RbUndo.Checked) { $w.Mode = 'undo'; $w.OK = $true; $w.Form.Close(); return }
        if ($w.Index -eq 2 -and -not (Get-SearchValue $w.Cpu)) { [void][System.Windows.Forms.MessageBox]::Show('Please pick your processor from the list (or type it and choose the last line).', 'CRB optimization'); return }
        if ($w.Index -eq 3 -and -not (Get-SearchValue $w.Gpu)) { [void][System.Windows.Forms.MessageBox]::Show('Please pick your graphics card from the list (or type it and choose the last line).', 'CRB optimization'); return }
        if ($w.Index -eq $w.Pages.Count - 1) {
            Read-Wizard
            $w.Mode = $(if ($w.RbCheck.Checked) { 'check' } else { 'boost' })
            $w.OK = $true; $w.Form.Close(); return
        }
        Show-Page ($w.Index + 1)
    })

    Show-Page 0
    [void]$form.ShowDialog()
    $form.Dispose()
    return $script:W
}

# =====================================================================================
#  CHECKS (read only)
# =====================================================================================
function Check-System($p) {
    Head 'Your PC'
    foreach ($s in (Format-Specs $p)) { Info $s }
    $os = Get-CimInstance Win32_OperatingSystem
    Info ('Windows:    ' + $os.Caption + ' build ' + $os.BuildNumber)
}

function Check-Ram($p, $board) {
    Head 'Memory (RAM)'
    $sticks = @(Get-CimInstance Win32_PhysicalMemory)
    $totalGB = [math]::Round((($sticks | Measure-Object Capacity -Sum).Sum) / 1GB)
    $speed = ($sticks | Measure-Object ConfiguredClockSpeed -Minimum).Minimum
    Info ("Windows sees {0} GB in {1} stick(s), running at {2} MT/s. Your RAM is rated {3} MT/s." -f $totalGB, $sticks.Count, $speed, $p.RamSpeed)

    if ($sticks.Count -eq 1 -and -not $p.Laptop) {
        Warn 'Only ONE RAM stick = single channel. The CPU loses a lot of speed this way (often 10-25% fewer FPS).'
        AddTodo ('RAM is single channel (1 stick). Add a 2nd identical stick ({0} GB {1}-{2}) so it runs dual channel. Biggest upgrade for little money.' -f $totalGB, $p.RamType, $p.RamSpeed)
    } elseif ($sticks.Count -eq 1) {
        Warn 'Only one RAM stick (single channel). On many laptops a second stick can be added - check your model.'
    } else { Good 'Dual channel - good.' }

    if ($speed -and $p.RamSpeed -and $speed -lt ($p.RamSpeed - 100)) {
        if ($p.Laptop) {
            Warn ("RAM runs at {0} instead of {1}. Laptops usually can not change this - normal." -f $speed, $p.RamSpeed)
        } else {
            Warn ("RAM runs at only {0} MT/s instead of {1}. The memory profile (XMP/EXPO) is OFF in the BIOS." -f $speed, $p.RamSpeed)
            $where = switch ($board) {
                'gigabyte' { '"Tweaker" tab -> "Extreme Memory Profile (X.M.P.)" -> Profile1' }
                'asus'     { '"Ai Tweaker" -> "Ai Overclock Tuner" -> XMP / D.O.C.P. / EXPO' }
                'msi'      { '"OC" -> "A-XMP" or "Extreme Memory Profile" -> Profile 1' }
                'asrock'   { '"OC Tweaker" -> "DRAM Configuration" -> Load XMP/EXPO Setting' }
                default    { 'look for "XMP", "EXPO" or "DOCP" and choose Profile 1' }
            }
            AddTodo ('Turn on the RAM profile in the BIOS: restart, press DEL repeatedly -> ' + $where + ' -> F10 (Save & Exit). RAM then runs at ' + $p.RamSpeed + '. Often +10% FPS.')
        }
    } elseif ($speed) { Good ("RAM runs at full speed ({0} MT/s)." -f $speed) }

    if ($p.RamGB -le 8 -and $p.Use -ne 'work') {
        Warn ('{0} GB RAM is tight for modern games.' -f $p.RamGB)
        AddTodo 'Close the web browser and Discord overlay while gaming. 16 GB RAM is recommended for games today.'
    }
}

function Check-Gpu($p, $plan) {
    Head 'Graphics driver'
    $gi = $plan.Gpu
    $gpus = @(Get-CimInstance Win32_VideoController)
    $basic = $gpus | Where-Object { $_.Name -like '*Basic Display*' -or $_.Name -like '*Standard VGA*' }
    $real = $gpus | Where-Object { $_.Name -notlike '*Basic Display*' -and $_.Name -notlike '*Standard VGA*' -and $_.Name -notmatch 'Mirror|Remote|Virtual' }
    $site = switch ($gi.Vendor) { 'nvidia' { 'nvidia.com/drivers' } 'amd' { 'amd.com/support' } 'intel' { 'intel.com/arc (or intel.com/support)' } default { 'the maker''s website' } }
    if ($basic -and -not $real) {
        Warn 'NO real graphics driver installed (Windows "Basic Display Adapter"). Games will run terribly.'
        AddTodo ('Install the graphics driver for ' + $p.Gpu + ' from ' + $site + '. Then run CRB optimization again.')
        return $false
    }
    $main = $real | Sort-Object { if ($_.Name -match 'GeForce|Radeon RX|Arc') { 0 } else { 1 } } | Select-Object -First 1
    if ($main) {
        $date = $null; try { $date = $main.DriverDate } catch { }
        Info ($main.Name + ': driver ' + $main.DriverVersion + $(if ($date) { '  from ' + $date.ToString('yyyy-MM-dd') } else { '' }))
        if ($date -and $date -lt (Get-Date).AddMonths(-6)) {
            Warn 'Graphics driver is older than 6 months. New drivers often give more FPS in new games.'
            AddTodo ('Update the graphics driver from ' + $site + '.')
        } else { Good 'Graphics driver is recent.' }
    }
    switch ($gi.Vendor) {
        'amd' {
            if (-not $gi.Integrated -and -not (Get-Installed 'AMD Software*')) {
                Warn 'The "AMD Software: Adrenalin Edition" app is missing.'
                AddTodo 'Install "AMD Software: Adrenalin Edition" from amd.com/support - driver updates, FSR, Anti-Lag, FreeSync settings.'
            }
        }
        'nvidia' {
            if (-not (Get-Installed 'NVIDIA App*') -and -not (Get-Installed 'NVIDIA GeForce Experience*')) {
                Info 'Tip: the "NVIDIA App" (nvidia.com) keeps the driver up to date and has game settings.'
            }
        }
    }
    if ($plan.Cpu.Vendor -eq 'amd' -and -not $p.Laptop) {
        $chipset = Get-Installed 'AMD Chipset Software*'
        if ($chipset) { Good ('AMD chipset driver installed (' + $chipset.DisplayVersion + ').') }
        else {
            Warn 'AMD chipset driver not found. It helps the Ryzen CPU boost and save power correctly.'
            AddTodo 'Install the "AMD Chipset Driver" for your mainboard from amd.com/support (Chipsets).'
        }
    }
    return $true
}

function Check-Disk($p) {
    Head 'Storage'
    $c = Get-Volume -DriveLetter C -ErrorAction SilentlyContinue
    if ($c) {
        $freePct = [math]::Round(100 * $c.SizeRemaining / $c.Size)
        Info ("C: {0} GB free of {1} GB ({2}%)" -f [math]::Round($c.SizeRemaining / 1GB), [math]::Round($c.Size / 1GB), $freePct)
        if ($freePct -lt 15) {
            Warn 'Less than 15% free. Drives get slower when nearly full.'
            AddTodo 'Free up space on C: (uninstall games you do not play). Keep at least 15% free.'
        } else { Good 'Enough free space.' }
    }
    foreach ($d in Get-PhysicalDisk -ErrorAction SilentlyContinue) {
        $wear = $null
        try { $wear = ($d | Get-StorageReliabilityCounter -ErrorAction Stop).Wear } catch { }
        $line = "{0} ({1}, {2}) health: {3}" -f $d.FriendlyName, $d.BusType, $d.MediaType, $d.HealthStatus
        if ($null -ne $wear) { $line += ", wear $wear%" }
        if ($d.HealthStatus -eq 'Healthy') { Good $line } else { Warn $line; AddTodo ("Disk '" + $d.FriendlyName + "' does not report Healthy. Back up your files and contact the shop.") }
    }
    if ($p.Storage -like '*HDD*') {
        Warn 'Windows is on a hard drive. This is the slowest part of the PC by far.'
        AddTodo 'Biggest upgrade: move Windows to an SSD (a 500 GB - 1 TB SSD is cheap). Boot and loading get 5-10x faster.'
    }
}

function Check-Startup {
    Head 'Programs that start with Windows'
    $items = @(Get-CimInstance Win32_StartupCommand -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Name -Unique)
    if ($items.Count -eq 0) { Good 'None found.'; return }
    foreach ($i in $items) { Info ("- " + $i) }
    if ($items.Count -gt 8) {
        Warn ("{0} programs start with Windows. That slows down booting." -f $items.Count)
        AddTodo 'Turn off autostart apps you do not need: Ctrl+Shift+Esc -> "Startup apps" -> right click -> Disable. (Leave graphics, audio and driver entries on.)'
    } else { Good 'Not too many - fine.' }
}

function Check-Security($p) {
    Head 'Memory Integrity (Core Isolation)'
    $hvci = Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\DeviceGuard\Scenarios\HypervisorEnforcedCodeIntegrity' -Name Enabled -ErrorAction SilentlyContinue
    if ($hvci -and $hvci.Enabled -eq 1) {
        Info 'ON. It protects against some malware.'
        if ($p.Use -ne 'work') {
            Info 'It costs about 3-8% FPS in games. CRB optimization leaves it ON (security first).'
            Info 'Switch it off yourself if you want: Windows Security -> Device security -> Core isolation.'
        }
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
        Checkpoint-Computer -Description 'Before CRB optimization' -RestorePointType MODIFY_SETTINGS -ErrorAction Stop
        Done 'Restore point "Before CRB optimization" created.' 'Safety restore point made'
        return $true
    } catch {
        Warn ('Could not create a restore point: ' + $_.Exception.Message)
        return (Ask 'Continue anyway? (UNDO.bat still works without it)' $false)
    }
}

function Boost-RefreshRate($p) {
    Head 'Monitor refresh rate (smoothness)'
    $cur = $null
    try { $cur = [PCBoostDisplay]::Current() } catch { }
    if (-not $cur) { Warn 'Could not read the display settings.'; return }
    $best = [PCBoostDisplay]::BestHz()
    Info ("Screen: {0}x{1} at {2} Hz. You said your monitor does {3} Hz. The PC offers up to {4} Hz." -f $cur[0], $cur[1], $cur[3], $p.Hz, $best)
    if ($best -lt ($p.Hz - 2)) {
        Warn ("Your monitor should do {0} Hz but Windows only offers {1} Hz." -f $p.Hz, $best)
        AddTodo ('Monitor stuck below ' + $p.Hz + ' Hz. Fixes, in order: 1) install the graphics driver, 2) use a DisplayPort cable (or an HDMI 2.0+ cable), plugged into the GRAPHICS CARD, not the mainboard, 3) in the monitor''s own menu, turn on any "overclock" / high refresh option, 4) run CRB optimization again.')
    }
    if ($best -le $cur[3]) { Good ("Already on the highest refresh rate available ({0} Hz)." -f $cur[3]); return }
    Warn ("Windows is using {0} Hz although {1} Hz is possible. Mouse, scrolling and games get smoother at {1} Hz." -f $cur[3], $best)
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

function Set-PowerScheme([string]$guid) {
    $active = (powercfg /getactivescheme) -join ' '
    $now = [regex]::Match($active, '[0-9a-fA-F-]{36}').Value
    if ($now -eq $guid) { return 'same' }
    if ($null -eq $script:Backup.PowerScheme) { $script:Backup.PowerScheme = $now; Save-Backup }
    powercfg /setactive $guid 2>$null | Out-Null
    if ($LASTEXITCODE -ne 0) {
        powercfg /duplicatescheme $guid $guid 2>$null | Out-Null
        powercfg /setactive $guid 2>$null | Out-Null
    }
    if ($LASTEXITCODE -eq 0) { return 'ok' } else { return 'fail' }
}

function Boost-Power($p, $plan) {
    Head 'Power plan'
    $high = '8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c'
    $balanced = '381b4222-f694-41f0-9685-ff5bb260df2e'
    switch ($plan.Power) {
        'laptop' {
            Info 'Laptop: power plan left alone to protect battery life.'
            AddTodo 'Laptop: when plugged in, set Settings -> System -> Power & battery -> Power mode = "Best performance". Always game with the charger connected.'
        }
        'balanced' {
            $r = Set-PowerScheme $balanced
            if ($r -eq 'same') { Good ('Balanced plan active - correct for the ' + $p.Cpu + '.') }
            elseif ($r -eq 'ok') { Done ('Balanced plan active: the ' + $p.Cpu + ' needs it so games run on the fast (3D V-Cache) cores.') 'Power plan: Balanced (right for X3D)' }
            else { Warn 'Could not switch the power plan.' }
            AddTodo 'For the X3D processor: keep the "AMD Chipset Driver" and the Xbox Game Bar installed - they send games to the right cores.'
        }
        default {
            $r = Set-PowerScheme $high
            if ($r -eq 'same') { Good 'Already on "High performance".' }
            elseif ($r -eq 'ok') { Done '"High performance" power plan active: CPU reacts faster, no more lag spikes from power saving.' 'Power plan: High performance' }
            else { Warn 'Could not switch the power plan.'; return }
            # Never let the PCIe link (graphics card, NVMe) or USB go to sleep while the PC is on.
            powercfg /setacvalueindex $high SUB_PCIEXPRESS ASPM 0 2>$null | Out-Null
            powercfg /setacvalueindex $high 2a737441-1930-4402-8d77-b2bebba308a3 48e6b7a6-50f5-4782-a5d4-53bb8f07e226 0 2>$null | Out-Null
            powercfg /setactive $high 2>$null | Out-Null
        }
    }
}

function Boost-Gaming($p, $plan) {
    Head 'Gaming settings'
    if (-not $plan.Gaming) { Info 'Skipped - you use this PC for work, school and everyday things.'; return }
    Set-Reg 'HKCU:\Software\Microsoft\GameBar' 'AutoGameModeEnabled' 1
    Set-Reg 'HKCU:\Software\Microsoft\GameBar' 'AllowAutoGameMode' 1
    Done 'Game Mode on.' 'Game Mode: on'

    if ($plan.Hags) {
        Set-Reg 'HKLM:\SYSTEM\CurrentControlSet\Control\GraphicsDrivers' 'HwSchMode' 2
        Done ('Hardware-accelerated GPU scheduling on (supported by your ' + $p.Gpu + '; active after restart).') 'GPU scheduling: on'
    } else { Info 'GPU scheduling left as is (no benefit for your graphics).' }

    Set-Reg 'HKCU:\System\GameConfigStore' 'GameDVR_Enabled' 0
    Set-Reg 'HKCU:\Software\Microsoft\Windows\CurrentVersion\GameDVR' 'AppCaptureEnabled' 0
    Done 'Xbox background recording off (the Xbox Game Bar itself still works: Win+G).' 'Xbox background recording: off'

    $dx = 'HKCU:\Software\Microsoft\DirectX\UserGpuPreferences'
    $cur = (Get-ItemProperty $dx -Name DirectXUserGlobalSettings -ErrorAction SilentlyContinue).DirectXUserGlobalSettings
    if (-not $cur) { $cur = '' }
    if ($cur -notmatch 'SwapEffectUpgradeEnable=1') {
        $new = (($cur -replace 'SwapEffectUpgradeEnable=\d;?', '') + 'SwapEffectUpgradeEnable=1;')
        Set-Reg $dx 'DirectXUserGlobalSettings' $new 'String'
    }
    Done 'Optimizations for windowed games on.' 'Windowed-game optimizations: on'

    if ($plan.Priority) {
        $mm = 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Multimedia\SystemProfile'
        Set-Reg $mm 'SystemResponsiveness' 10
        Set-Reg "$mm\Tasks\Games" 'GPU Priority' 8
        Set-Reg "$mm\Tasks\Games" 'Priority' 6
        Set-Reg "$mm\Tasks\Games" 'Scheduling Category' 'High' 'String'
        Done 'Games get higher CPU and GPU priority.' 'Games: higher priority'
    } else { Info 'Game priority left at default so streaming/recording keeps enough power.' }
}

function Boost-Quiet {
    Head 'Less background noise'
    Set-Reg 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\DeliveryOptimization' 'DODownloadMode' 0
    Done 'Windows no longer uploads updates to other PCs (saves internet + disk use).' 'Update sharing with other PCs: off'
    $cdm = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\ContentDeliveryManager'
    foreach ($n in 'SilentInstalledAppsEnabled', 'SubscribedContent-338388Enabled', 'SubscribedContent-338389Enabled',
                   'SubscribedContent-353694Enabled', 'SubscribedContent-353696Enabled', 'SystemPaneSuggestionsEnabled') {
        Set-Reg $cdm $n 0
    }
    Done 'No more auto-installed promo apps and tips/ads in Start and Settings.' 'Ads and promo apps: off'
    Set-Reg 'HKCU:\Control Panel\Desktop' 'MenuShowDelay' '100' 'String'
    Done 'Menus open faster (no visual change).' 'Menus: open faster'
}

function Boost-Clean($plan) {
    Head 'Cleanup'
    $bytes = 0
    foreach ($dir in @($env:TEMP, "$env:SystemRoot\Temp")) {
        Get-ChildItem $dir -Recurse -Force -ErrorAction SilentlyContinue |
            Where-Object { -not $_.PSIsContainer -and $_.LastWriteTime -lt (Get-Date).AddDays(-1) } |
            ForEach-Object { $bytes += $_.Length; Remove-Item $_.FullName -Force -ErrorAction SilentlyContinue }
    }
    $mb = [math]::Round($bytes / 1MB)
    Done ("Temporary files removed ({0} MB)." -f $mb) ("Temp files deleted: {0} MB" -f $mb)
    if ($plan.Trim) {
        try {
            Optimize-Volume -DriveLetter C -ReTrim -ErrorAction Stop | Out-Null
            Done 'SSD TRIM done (keeps the SSD fast).' 'SSD: TRIM done'
        } catch { Info 'TRIM skipped (Windows does it weekly anyway).' }
    }
}

# =====================================================================================
#  UNDO
# =====================================================================================
function Run-Undo {
    Head 'UNDO: putting everything back'
    if (-not (Test-Path $BackupFile)) { Good 'Nothing to undo - CRB optimization has not changed this PC.'; return }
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
    Info 'Restart the PC to finish. (A Windows restore point "Before CRB optimization" also exists if you ever need it.)'
}

# =====================================================================================
#  REPORT + tips that depend on the specs
# =====================================================================================
function Add-SpecTips($p, $plan, $board) {
    $gi = $plan.Gpu
    if (-not $p.Laptop -and $gi.ReBar) {
        $name = if ($plan.Cpu.Vendor -eq 'amd' -and $gi.Vendor -eq 'amd') { 'Smart Access Memory (Resizable BAR)' } else { 'Resizable BAR' }
        $where = switch ($board) {
            'gigabyte' { '"Settings" -> "IO Ports" -> Above 4G Decoding = Enabled, Re-Size BAR Support = Auto' }
            'asus'     { '"Advanced" -> "PCI Subsystem Settings" -> Above 4G Decoding = Enabled, Re-Size BAR Support = Auto' }
            'msi'      { '"Settings" -> "Advanced" -> "PCIe/PCI Sub-system Settings" -> Above 4G memory = Enabled, Re-Size BAR Support = Auto' }
            'asrock'   { '"Advanced" -> "Chipset Configuration" -> Above 4G Decoding = Enabled, C.A.M. / Re-Size BAR = Enabled' }
            default    { 'turn on "Above 4G Decoding" and "Re-Size BAR Support"' }
        }
        $gain = if ($gi.Vendor -eq 'intel') { 'Intel Arc NEEDS this - without it games run up to 40% slower!' } else { 'Usually +2-10% FPS.' }
        AddTodo ('BIOS (DEL at startup): ' + $where + '. This turns on ' + $name + '. ' + $gain + ' (Works when CSM is Disabled, normal for Windows 11.)')
    }
    AddTodo 'Run Windows Update until nothing is left: Settings -> Windows Update -> Check for updates (also "Advanced options -> Optional updates").'
    if ($plan.Gaming) {
        switch ($gi.Vendor) {
            'amd'    { if (-not $gi.Integrated) { AddTodo 'AMD Software -> Gaming -> Graphics: turn on Radeon Anti-Lag. Display tab: FreeSync ON (also in the monitor menu). In heavy games use FSR "Quality".' } }
            'nvidia' { AddTodo 'In games: NVIDIA Reflex = On, DLSS "Quality" in heavy games (RTX cards). NVIDIA Control Panel -> "Set up G-SYNC" -> enable for your monitor if it supports FreeSync/G-SYNC.' }
            'intel'  { if (-not $gi.Integrated) { AddTodo 'Intel Arc: keep the Intel graphics driver very up to date (big FPS gains with every update). In heavy games use XeSS "Quality".' } }
        }
        if ($gi.Integrated) {
            AddTodo 'No graphics card: play at Low/Medium settings, use FSR/upscaling at 720p-900p. Dual-channel RAM matters MOST for integrated graphics.'
        } else {
            $h = 0; if ($p.Resolution -match 'x(\d+)') { $h = [int]$Matches[1] }
            if ($gi.Vram -gt 0 -and $gi.Vram -le 4) { AddTodo ('Your card has {0} GB video memory: use Medium textures to avoid stutter.' -f $gi.Vram) }
            elseif ($gi.Vram -gt 0 -and $gi.Vram -le 8 -and $h -ge 1440) { AddTodo ('{0} GB video memory at {1}: set textures to High (not Ultra) to avoid stutter.' -f $gi.Vram, $p.Resolution) }
            elseif ($gi.Vram -gt 0 -and $gi.Vram -le 8) { AddTodo ('{0} GB video memory: in the newest games keep textures at High instead of Ultra if they stutter.' -f $gi.Vram) }
        }
        if ($p.Hz -gt 60) { AddTodo ('In games: turn V-Sync OFF and cap FPS at {0} (the monitor''s refresh rate) for smooth, low-lag play.' -f ($p.Hz - 3)) }
    }
}

function Finish([bool]$changed) {
    if ($script:Changes.Count -gt 0) {
        Head 'What CRB optimization changed'
        foreach ($c in $script:Changes) { Say ("  + " + $c) 'Green' }
    } elseif ($changed) {
        Head 'What CRB optimization changed'
        Say '  Nothing - everything was already set up well.' 'Green'
    }
    Head 'What YOU should still do'
    $n = 1
    foreach ($t in $script:Todo) { Say ("  {0}. {1}" -f $n, $t) 'White'; $n++ }
    if ($changed) {
        Say ''
        Say '  Restart the PC now so every change takes effect.' 'Green'
        Say '  Changed your mind? Run UNDO.bat from the stick - it puts everything back.' 'Gray'
    }
    $name = "CRB-optimization-report_$Stamp.txt"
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
Write-Host '  Safe tune-up for your PC. Every change can be undone with UNDO.bat.' -ForegroundColor Gray
Write-Host '  Windows keeps its look - no visual effects are turned off.' -ForegroundColor Gray

$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) { Write-Host ''; Write-Host '  Please start it with START.bat (it needs admin rights).' -ForegroundColor Red; return }

if ($Mode -eq 'undo') { Run-Undo; return }

Write-Host ''
Write-Host '  Reading your hardware...' -ForegroundColor DarkGray
$specs = Detect-Specs
$saved = Load-Profile
if ($saved) {
    # Keep what you typed last time, but always use what Windows detects right now.
    foreach ($k in @($saved.Keys)) { if ($k -notlike '*Detected') { $specs[$k] = $saved[$k] } }
}

if ($Mode -eq 'menu') {
    $wiz = $null
    try {
        Write-Host '  The setup window is open - continue there.' -ForegroundColor Cyan
        $wiz = Show-Wizard $specs
    } catch {
        Write-Host ('  Could not open the setup window (' + $_.Exception.Message + '). Using the detected specs instead.') -ForegroundColor Yellow
    }
    if ($wiz) {
        if (-not $wiz.OK) { Write-Host '  Cancelled - nothing was changed.' -ForegroundColor Gray; return }
        $Mode = $wiz.Mode
        $specs = $wiz.P
    } else {
        Write-Host ''
        foreach ($s in (Format-Specs $specs)) { Write-Host ('  ' + $s) }
        Write-Host ''
        Write-Host '  1 = Optimize   2 = Only check   3 = Undo   4 = Exit' -ForegroundColor White
        switch ((Read-Host '  Choose 1-4').Trim()) { '1' { $Mode = 'boost' } '2' { $Mode = 'check' } '3' { $Mode = 'undo' } default { return } }
    }
}

if ($Mode -eq 'undo') { Run-Undo; return }

Save-Profile $specs
$plan  = Get-Plan $specs
$board = Get-BoardMaker

Check-System $specs
Check-Ram $specs $board
$hasDriver = Check-Gpu $specs $plan
Check-Disk $specs
Check-Startup
Check-Security $specs
Add-SpecTips $specs $plan $board

if ($Mode -eq 'check') { Finish $false; return }

Say ''
if (-not (New-RestorePoint)) { Finish $false; return }
if ($hasDriver) { Boost-RefreshRate $specs } else { Head 'Monitor refresh rate'; Info 'Skipped: install the graphics driver first, then run CRB optimization again.' }
Boost-Power $specs $plan
Boost-Gaming $specs $plan
Boost-Quiet
Boost-Clean $plan
Finish $true
