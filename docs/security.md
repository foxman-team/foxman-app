# App lock

Foxman has **app lock only** — there is no vault and no encrypted project store.

## Master password

- `src/security/masterPassword.ts` — PBKDF2-SHA256, 100k iterations, 16-byte salt, 256-bit verifier
- Record `{ version, salt, hash, iterations }` under `foxman-master-password`
- API: `verifyMasterPassword`, `enableMasterPassword`, `changeMasterPassword`, `disableMasterPassword`, `hasMasterPassword`, `validateMasterPasswordInput`
- No master password → app opens unlocked

## Lock behavior

- Prefs: `foxman-security-prefs` (`autoLockEnabled`, `autoLockMinutes`, `lockOnBlurEnabled`)
- `useLockGuards` — idle timer + `visibilitychange`. Never use `window.blur` (false-triggers in Tauri dialogs)
- Lock screen is `src/security/lock-screen/`
- Header Lock button only renders when a master password is set
