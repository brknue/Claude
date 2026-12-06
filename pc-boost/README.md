# PC Boost

A safe, reversible tune-up for a new Windows 11 gaming PC — made for the Systemtreff build
(Ryzen 5 5600 · Gigabyte A520M H · 16 GB DDR4-3200 · Radeon RX 7600 8 GB · Kingston NV3 1 TB · 27" FHD monitor),
but it works on any Windows 10/11 PC.

## Put it on the USB stick

Copy the **PC-Boost** folder (`START.bat`, `UNDO.bat`, `tools\PCBoost.ps1`) to the stick, or unzip `PC-Boost.zip` onto it.

## Use it

1. Plug the stick into the new PC and double-click **START.bat** → click **Yes** when Windows asks for admin rights.
   (If a blue "Windows protected your PC" box shows up: **More info → Run anyway**.)
2. Pick **1 = Boost my PC**. It checks the PC, makes a Windows restore point, then optimizes.
3. At the end it shows a short list **"What PC Boost changed"**, then **"What YOU should still do"** (BIOS settings and drivers a program can't change for you).
4. Restart the PC.

**UNDO.bat** puts every change back. A report `PC-Boost-report_….txt` is saved on the stick.

## What it checks

- RAM: is it running at 3200 (XMP/EXPO on)? Is it dual channel (2 sticks)? — on Ryzen these two matter most.
- AMD graphics driver, AMD Software (Adrenalin) and AMD chipset driver installed and recent.
- SSD health and free space, autostart programs, Memory Integrity.

## What it changes

| Change | Why |
|---|---|
| Monitor refresh rate → highest the monitor supports (same resolution, 15-second "keep?" test like Windows) | Many PCs ship at 60 Hz although the monitor does 75/100/144 Hz — the biggest "smoothness" fix |
| "High performance" power plan, no PCIe/USB power saving | No lag spikes from the CPU/GPU slowing down |
| Game Mode on, hardware-accelerated GPU scheduling on, windowed-game optimizations on | Lower input lag, steadier FPS |
| Xbox background recording off | It records the screen during games all the time |
| Higher CPU/GPU priority for games | Less stutter from background tasks |
| No promo app installs / ads, no uploading updates to other PCs | Less background load |
| Temp files cleanup, SSD TRIM | Housekeeping |

It does **not** turn off animations, transparency or any other part of Windows' look, does not touch antivirus,
Windows Update or security features, and does not install anything.

## Honest expectations

A new PC with these parts is already fast. The program fixes the things that are often wrong on new PCs and make
a real difference (refresh rate, drivers, RAM profile, power plan, background recording). Turning on XMP and
Resizable BAR in the BIOS (explained by the program) usually brings more FPS than every Windows tweak together.
