//! Windows: SetupAPI for what is plugged in, and the parent of each disk to tie a drive letter to its USB device.
use super::{Port, Seen}; use crate::Res;
use std::{ffi::OsStr, os::windows::ffi::OsStrExt, path::{Path, PathBuf}, ptr::{null, null_mut}};
use windows_sys::{core::GUID, Win32::{Devices::DeviceAndDriverInstallation::*, Foundation::*, Storage::FileSystem::*, System::{Diagnostics::Debug::*, Ioctl::*, IO::DeviceIoControl}}};
const DISK: GUID = GUID { data1: 0x53f56307, data2: 0xb6bf, data3: 0x11d0, data4: [0x94, 0xf2, 0x00, 0xa0, 0xc9, 0x1e, 0xfb, 0x8b] };
fn w(s: &str) -> Vec<u16> { OsStr::new(s).encode_wide().chain([0]).collect() }
fn s(b: &[u16]) -> String { String::from_utf16_lossy(&b[..b.iter().position(|c| *c == 0).unwrap_or(b.len())]) }
struct H(HANDLE); impl Drop for H { fn drop(&mut self) { unsafe { CloseHandle(self.0); } } }
fn open(path: &[u16], access: u32) -> Option<H> { let h = unsafe { CreateFileW(path.as_ptr(), access, FILE_SHARE_READ | FILE_SHARE_WRITE, null(), OPEN_EXISTING, 0, null_mut()) }; (h != INVALID_HANDLE_VALUE).then_some(H(h)) }
fn ioctl(h: &H, code: u32, input: Option<&[u8]>, out: Option<&mut [u8]>) -> bool { let mut n = 0; let (i, il) = input.map(|b| (b.as_ptr(), b.len())).unwrap_or((null(), 0)); let (o, ol) = out.map(|b| (b.as_mut_ptr(), b.len())).unwrap_or((null_mut(), 0)); unsafe { DeviceIoControl(h.0, code, i as _, il as u32, o as _, ol as u32, &mut n, null_mut()) != 0 } }
/// (device type, disk number)
fn number(h: &H) -> Option<(u32, u32)> { let mut b = [0u8; 12]; ioctl(h, IOCTL_STORAGE_GET_DEVICE_NUMBER, None, Some(&mut b)).then(|| (u32::from_le_bytes(b[0..4].try_into().unwrap()), u32::from_le_bytes(b[4..8].try_into().unwrap()))) }
/// USB\VID_05AC&PID_1262\000A27... to (pid, serial)
fn apple(id: &str) -> Option<(String, String)> { let up = id.to_uppercase(); let r = up.strip_prefix("USB\\VID_05AC&PID_")?; let (pid, rest) = (r.get(..4)?, r.get(4..)?); let serial = rest.strip_prefix('\\')?; Some((pid.to_string(), serial.to_string())) }
fn id_of(inst: u32) -> Option<String> { let mut b = [0u16; 512]; (unsafe { CM_Get_Device_IDW(inst, b.as_mut_ptr(), 512, 0) } == CR_SUCCESS).then(|| s(&b)) }
fn usb() -> Vec<(String, String)> {
    let mut v = vec![];
    unsafe { let set = SetupDiGetClassDevsW(null(), w("USB").as_ptr(), null_mut(), DIGCF_PRESENT | DIGCF_ALLCLASSES); if set == -1 { return v; }
        let mut d: SP_DEVINFO_DATA = std::mem::zeroed(); d.cbSize = std::mem::size_of::<SP_DEVINFO_DATA>() as u32; let mut i = 0;
        while SetupDiEnumDeviceInfo(set, i, &mut d) != 0 { i += 1; if let Some(a) = id_of(d.DevInst).as_deref().and_then(apple) { v.push(a); } }
        SetupDiDestroyDeviceInfoList(set); }
    v
}
/// disk number to the Apple device it hangs on
fn disks() -> Vec<(u32, (String, String))> {
    let mut v = vec![];
    unsafe { let set = SetupDiGetClassDevsW(&DISK, null(), null_mut(), DIGCF_PRESENT | DIGCF_DEVICEINTERFACE); if set == -1 { return v; }
        let mut i = 0; let mut face: SP_DEVICE_INTERFACE_DATA = std::mem::zeroed(); face.cbSize = std::mem::size_of::<SP_DEVICE_INTERFACE_DATA>() as u32;
        while SetupDiEnumDeviceInterfaces(set, null(), &DISK, i, &mut face) != 0 { i += 1;
            let mut buf = vec![0u32; 512]; let det = buf.as_mut_ptr() as *mut SP_DEVICE_INTERFACE_DETAIL_DATA_W; (*det).cbSize = std::mem::size_of::<SP_DEVICE_INTERFACE_DETAIL_DATA_W>() as u32;
            let mut dev: SP_DEVINFO_DATA = std::mem::zeroed(); dev.cbSize = std::mem::size_of::<SP_DEVINFO_DATA>() as u32;
            if SetupDiGetDeviceInterfaceDetailW(set, &face, det, 2048, null_mut(), &mut dev) == 0 { continue; }
            let mut at = dev.DevInst; let mut who = None;
            for _ in 0..4 { let mut up = 0; if CM_Get_Parent(&mut up, at, 0) != CR_SUCCESS { break; } at = up; if let Some(a) = id_of(at).as_deref().and_then(apple) { who = Some(a); break; } }
            let Some(who) = who else { continue };
            let p = std::ptr::addr_of!((*det).DevicePath) as *const u16; let mut n = 0; while n < 900 && *p.add(n) != 0 { n += 1; } let path: Vec<u16> = std::slice::from_raw_parts(p, n).iter().copied().chain([0]).collect();
            if let Some((_, num)) = open(&path, 0).as_ref().and_then(number) { v.push((num, who)); }
        }
        SetupDiDestroyDeviceInfoList(set); }
    v
}
pub struct Windows;
impl Port for Windows {
    fn scan(&self) -> Vec<Seen> {
        // an empty card reader must not make Windows ask for a disk
        unsafe { SetThreadErrorMode(SEM_FAILCRITICALERRORS, null_mut()); }
        let mut out = vec![]; let disks = disks(); let mask = if disks.is_empty() { 0 } else { unsafe { GetLogicalDrives() } };
        for l in 0..26 { if mask >> l & 1 == 0 { continue; } let c = (b'A' + l as u8) as char;
            let Some((7, num)) = open(&w(&format!("\\\\.\\{c}:")), 0).as_ref().and_then(number) else { continue };       // 7: FILE_DEVICE_DISK
            let Some((_, (pid, serial))) = disks.iter().find(|d| d.0 == num) else { continue };
            let root = w(&format!("{c}:\\")); let mut fs = [0u16; 32]; let (mut free, mut total) = (0u64, 0u64);
            let ok = unsafe { GetVolumeInformationW(root.as_ptr(), null_mut(), 0, null_mut(), null_mut(), null_mut(), fs.as_mut_ptr(), 32) } != 0; let sp = unsafe { GetDiskFreeSpaceExW(root.as_ptr(), &mut free, &mut total, null_mut()) } != 0;
            out.push(Seen { pid: pid.clone(), serial: serial.clone(), root: Some(PathBuf::from(format!("{c}:\\"))), capacity: sp.then_some(total), free: sp.then_some(free), filesystem: ok.then(|| s(&fs)), simulated: false }); }
        for (pid, serial) in usb() { if !out.iter().any(|x| x.serial == serial && x.pid == pid) { out.push(Seen { pid, serial, root: None, capacity: None, free: None, filesystem: None, simulated: false }); } }
        // phones, keyboards and headphones are Apple devices too
        out.retain(|x| crate::profiles::by_usb(&x.pid).is_some() || crate::profiles::by_dfu(&x.pid).is_some()); out
    }
    /// The same request as Eject in File Explorer. EMBER sees it and takes its storage back.
    fn eject(&self, root: &Path) -> Res<()> {
        let c = root.to_string_lossy().chars().next().unwrap_or('?'); let h = open(&w(&format!("\\\\.\\{c}:")), GENERIC_READ | GENERIC_WRITE).ok_or("Windows did not let go of the iPod. Close windows that show its files and try again.")?;
        unsafe { FlushFileBuffers(h.0); }
        let mut locked = false; for _ in 0..20 { if ioctl(&h, FSCTL_LOCK_VOLUME, None, None) { locked = true; break; } std::thread::sleep(std::time::Duration::from_millis(250)); }
        if !locked { return Err("A program is still using the iPod. Close it, or the folder in File Explorer, and try again.".into()); }
        if !ioctl(&h, FSCTL_DISMOUNT_VOLUME, None, None) { return Err("Windows could not close the iPod's storage. Try again.".into()); }
        ioctl(&h, IOCTL_STORAGE_MEDIA_REMOVAL, Some(&[0]), None);
        if !ioctl(&h, IOCTL_STORAGE_EJECT_MEDIA, None, None) { return Err("Everything is saved, but Windows did not eject the iPod. Use Eject in File Explorer.".into()); }
        Ok(())
    }
    fn pulse(&self) -> u64 { let mut h = unsafe { GetLogicalDrives() } as u64; for (a, b) in usb() { for x in a.bytes().chain(b.bytes()) { h = (h ^ x as u64).wrapping_mul(0x100000001b3); } } h }
}
#[cfg(test)] mod tests { use super::*;
    #[test] fn ids() { assert_eq!(apple("USB\\VID_05AC&PID_1262\\000A2700"), Some(("1262".into(), "000A2700".into()))); assert_eq!(apple("USB\\VID_05AC&PID_12A8&MI_00\\6&1"), None); assert_eq!(apple("USB\\VID_1234&PID_1262\\0"), None); }
    #[test] fn scanning_is_safe_without_an_ipod() { let _ = Windows.scan(); let _ = Windows.pulse(); }
}
