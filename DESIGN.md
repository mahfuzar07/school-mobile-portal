# Projuktik School Mobile App — Design System (`DESIGN.md`)

> **Authority:** Canonical UI tokens, layout architecture, motion choreography, performance rules, and component modularity standards for `EDU-MOBILE-APP` (Student, Parent & Teacher React Native / Expo / NativeWind v5 app).

---

## 1. Visual Craft & Brand Tokens

| Token | Light | Dark | Usage |
|---|---|---|---|
| **Canvas** | `#fbf7f2` | `#0f1524` | Warm cream screen background (`bg-canvas dark:bg-navy-dark`) |
| **Surface / Card** | `#ffffff` | `#182034` | Pure white cards, docked bottom bar (`bg-canvas-card dark:bg-navy-card`) |
| **Deep Hero Navy** | `#192336` | `#182235` | Warm-amber-glowed Academic Overview & Spotlight hero surfaces |
| **Brand Primary** | `#fe8f28` | `#ff9f4c` | Primary CTA, active tab underline (`#ea580c` light), progress fill |
| **Primary Soft** | `#fdebd8` | `#30241d` | Avatar circles, soft icon badges |
| **Primary Light** | `#ffac53` | `#ffb870` | Secondary warm highlights & dark-mode accents |
| **Primary Text** | `#1b2a4a` | `#e8edf5` | Headings and primary values |
| **Muted Text** | `#64748b` | `#94a3b8` | Subtitles, metadata, captions |
| **Hairline Border** | `#ece5dc` | `#343b49` / `white/10` | Warm sand 1px card, header, and tab-bar dividers |

### Semantic Module Accents (`src/theme/designSystem.ts`)
Every module owns one consistent color accent across Home, Academic Hub, and Drawer:
- **Homework:** Amber (`#f59e0b`)
- **Class Routine:** Indigo (`#6366f1`)
- **Exam Results:** Brand Orange (`#fe8f28`)
- **Attendance:** Emerald (`#10b981`)
- **Quizzes:** Violet (`#8b5cf6`)
- **Fees & Tuition:** Sky (`#0ea5e9`)
- **Study Materials:** Cyan (`#06b6d4`)
- **Leave Requests:** Rose (`#f43f5e`)
- **Campus Services:** Teal (`#14b8a6`)
- **Certificates:** Slate (`#64748b`)

---

## 2. Layout & Screen Patterns (2026 EdTech Bento Standard)

1. **Calm Transparent-Icon Header (`ScreenHeader.tsx` / `ChatRoomHeader.tsx`):**
   - Safe-area top inset with slightly taller vertical rhythm (`Math.max(insets.top, 14) + 16`, bottom padding `20`), warm editorial surface (`#fdfbf8` / `#151b2b`), and a hairline bottom divider.
   - All header icon buttons (`Menu`, `Back`, `Bell`, mark-all-read, call/options, AuthBackButton) on every screen are **transparent and borderless** at rest (`h-11 w-11`, `rounded-full`, no background, border or shadow) with a soft pressed tint (`active:bg-black/5 dark:active:bg-white/10`), localized accessibility labels, and brand stroke color (`#ea580c` light / `#fe8f28` dark, `size={20}`, `strokeWidth={2}`).
   - **Single typography system (Inter):** every `Text`/`TextInput` renders through `AppText` / `AppTextInput` with the bundled **Inter** family (`Inter-Regular` 400, `Inter-Medium` 500, `Inter-SemiBold` 600, `Inter-Bold` 700, SIL OFL license in `assets/fonts/Inter-OFL.txt`) loaded at runtime via `expo-font` `useFonts` multi-face family and gated by a white/navy splash-safe shell before first paint. Titles use the Profile hierarchy (`font-bold`), section headings `font-semibold`, body/metadata `font-medium`; `font-extrabold`/`font-black` are not used.
   - **LinkedIn-style Bottom Navigation (`BottomTabBar.tsx`):** flat icon-over-label tabs (`19px` icons, `11px` labels), a single top hairline, and a **white safe-area background** extending to the bottom edge (dark `#151b2b`). Only the active tab is tinted primary (`#ea580c` light / `#fe8f28` dark) on both icon and label with a `font-semibold` label; there is no active pill, underline bar, or tinted background.
   - **Profile tab content:** grouped `ProfileSectionCard` surfaces (`ProfilePersonalTab`, `ProfileAcademicTab`, `ProfileContactsTab`, `ProfileDocumentsTab`, `ProfileHistoryTab`, `ProfileTeacherView`) with soft inner cards and divider lines only **between** rows (no border on the last item).
   - **Brand Identity (`BrandLogo.tsx` + Native Icon/Splash):** Light (`brand-logo-light.png`) and dark (`brand-logo-dark.png`) optimized transparent PNG logos switch automatically with `useThemeStore` on startup launch screen, `WelcomeScreen`, `RoleSelectScreen`, `SchoolSelectScreen`, and `LoginScreen` (when no tenant logo is active). `app.json` configures opaque `app-icon.png` (`1024×1024`), safe-zone padded `adaptive-icon-foreground.png` (`#ffffff` background), and theme-aware `expo-splash-screen` (`splash-icon-light.png` / `#ffffff`, `splash-icon-dark.png` / `#0f1524`).
   - **Android Edge-to-Edge System Navigation Bar (`SystemNavigationBar.tsx`):** the app opts into edge-to-edge but keeps the system navigation bar **white in light mode** and navy (`#0f1524`/`#151b2b` surfaces) in dark mode, never black. `expo-navigation-bar` plugin is configured with `enforceContrast: false`, `style: "dark"`, `hidden: false` (generates `android:enforceNavigationBarContrast=false`, `expoEnforceNavigationBarContrast=false`, `android:windowLightNavigationBar=true`, transparent bar), and `SystemNavigationBar` calls `NavigationBar.setStyle(isDark ? 'light' : 'dark')` + `setHidden(false)` on theme changes (dynamic require so older binaries without the native module keep running). `expo-system-ui` aligns the root window background (`#ffffff` light / `#0f1524` dark). All bottom surfaces behind the transparent bar stay white/navy: auth `SafeAreaView` is `bg-white` in light mode with bottom inset, `BottomTabBar` extends `#ffffff` / `#151b2b` through the bottom inset, and `ChatComposer` adds a white/navy strip under its composer padding.
   - **Keyboard-Safe Inputs (`src/components/ui/keyboard.tsx`):** all input screens and sheets use `KeyboardAwareView` (`behavior="padding"` on Android + iOS, not iOS-only), `KeyboardAwareScrollView`, or `KeyboardAwareFlatList`. These wrappers keep content above the keyboard and, through `AppTextInput` focus events, scroll the focused input into view above the keyboard using window-coordinate measurement (`measureInWindow`) with retries after keyboard animation. `ModalWrapper` centers dialogs above the keyboard, `ChangePasswordModal` and `CommunicationSafetySheet` scroll inside bounded heights, chat rooms scroll to the latest message when the keyboard opens, and `ChatComposer` drops its bottom safe-area gap while the keyboard is visible.
2. **SVG Gradient Hero Surfaces (`GradientCard.tsx`):**
   - OTA-safe `react-native-svg` linear + radial ambient glow heroes (`heroNavy` & `spotlightNavy`) powering `HomeSpotlightCard`, `AcademicHeroCard`, and `TeacherWorkspaceScreen` with frosted glass KPI chips (`tabular-nums`).
   - Paired with bespoke 3D studio artwork (`assets/images/hero-academic-3d.png`) blended seamlessly inside deep navy hero cards.
3. **Tactile Micro-Motion (`AnimatedPressable.tsx`):**
   - `react-native-reanimated` crisp press scale (`1 → 0.975` in `90ms`, return in `150ms`, `[0.22, 1, 0.36, 1]` deceleration — zero rubbery bounce) across bento cards, 4-column quick tiles, day pills, and hero CTAs.
4. **Smooth Sliding Navigation Drawer (`DrawerWrapper.tsx`):**
   - Parallel native-driver slide (`translateX`) + backdrop fade (`280ms` open / `220ms` close, `cubic-bezier(0.22, 1, 0.36, 1)`) with `PanResponder` swipe-left-to-close gesture and offset `#c2410c` active bar.
5. **Asymmetric Bento Hub (`AcademicScreen.tsx`):**
   - Featured `GradientCard` (`heroNavy`) with SVG `ProgressRing` (attendance %), glass GPA badge, pending task count, and live **"Up Next" Class Spotlight**.
   - Asymmetric bento grid (tall Homework progress card paired with stacked Results & Quizzes cards; 2-column Routine & Materials row) with elevated dark-mode cards (`#182034` on `#0f1524`).
   - Grouped elevated **Records & Campus** card with hairline row dividers and right disclosure chevrons.
6. **Actionable Spotlight (`HomeScreen.tsx`):**
   - Deep-navy `GradientCard` (`spotlightNavy`) with bespoke 3D cap+book artwork, frosted live status pill, non-wrapping `#ea580c` CTA, **4-column** entitlement-filtered squircle Quick Access grid, and a grouped editorial `HomeLatestNoticesSection` (no `StatusBadge` pills; left date tile, dot eyebrow, headline, preview, hairline row dividers).
7. **Vertical Timeline Agenda (`TimetableScreen.tsx`):**
   - Horizontal day-picker with activity dots + vertical timeline rail (`dot + symmetric line`) + glowing outer ring on the ongoing/next class.
8. **WCAG AA Light-Mode Contrast:**
   - Primary text/links/CTAs/active bottom-tab states on light surfaces use **`#c2410c` / `#ea580c`** (passing AA contrast against `#ffffff` / `#fff1e2`); dark surfaces retain luminous brand `#fe8f28`.

---

## 3. Performance & Scalability Rules

- **Virtualization First:** All dynamic/unbounded lists (messages, contacts, attendance records, exam results, fee invoices, homework, submissions) MUST use `FlatList` or `SectionList` with stable `keyExtractor`, `initialNumToRender`, and `windowSize`. Never map unbounded lists inside `ScrollView`.
- **Stable Query Keys:** `useAppData` stabilizes `routeParams`, `queryParams`, and `key` with deterministic serialization so inline objects never cause infinite refetches or unnecessary re-renders.
- **Query Cache Policy:** `staleTime: 60s`, `gcTime: 10m`, `refetchOnWindowFocus: false`, `refetchOnReconnect: true`.
- **Memoization:** Wrap list row cards, hero widgets, SVG rings, and bento grids in `React.memo`. Keep shadow presets in `CARD_SHADOW` (no fresh object literals in hot list items).
- **Zero Duplicated Formatters:** All date, GPA, BDT money, status tone, and next-class calculations live in `src/lib/formatters.ts` with unit tests.
- **Single Module Config:** Student/parent module definitions live in `src/config/modules.config.ts`.
- **Modularity Ceiling:** Keep screens lean and focused (`< 320` lines target); extract controllers/hooks, composers, and card sub-components into sibling modules.

---

## 4. Accessibility & Interaction

- Minimum touch target: **`44×44px`** (`h-11 w-11` / `min-h-11`).
- Every icon button carries `accessibilityRole="button"` and localized `accessibilityLabel`.
- Every screen provides loading (pulsing shimmer skeleton), error (with Retry button), and empty states.
- Full EN/BN i18n parity (`0` missing keys between `en.json` and `bn.json`).
