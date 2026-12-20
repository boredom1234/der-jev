# How to build UI/UX in this style

A general handbook for building a quiet, clean, deliberately restrained interface. It is not a
theme file and it is not specific to one product. The look is the visible result of a small set of
decisions about hierarchy, restraint, states, and feedback. Copy the decisions and you can apply
them to a fitness tracker, a banking app, a field-service tool, or a reading app.

The reference style has six traits:

1. **A quiet surface.** Dark, low-chroma backgrounds. No pure black, no pure white, no
   glassmorphism, no gradient soup.
2. **One accent.** A single warm color carries every action, selected state, and focus ring.
   Everything else is neutral.
3. **Two typefaces at most.** A display face for one or two hero lines, a UI face for everything
   else. Hierarchy comes from size, weight, and color — not from decoration.
4. **Bordered cards, not floating cards.** Thin 1px borders and surface shifts do the structural
   work. Shadows are reserved for things that actually float above the page.
5. **One job per screen.** A single primary action. Everything secondary is either quiet or lives
   in settings.
6. **States are designed, not implied.** Idle, loading, empty, error, missing prerequisite, partial
   success, and success all have their own copy, layout, and recovery action.

If you get those six right, the interface will feel "clean" even before you polish a single pixel.

---

## 1. Start with a token system, not a mockup

Before drawing screens, define the vocabulary. A clean interface is mostly the result of using a
small vocabulary consistently. If you allow ten grays and seven radii, the UI will look assembled
rather than designed.

### Color

Use four roles, not forty colors.

| Role | What it is | How many |
|---|---|---|
| Canvas | The page background | 1 |
| Surface | Cards, sheets, raised regions | 2–3 levels |
| Text | Primary, secondary, tertiary | 3 |
| Accent | Actions, selection, focus | 1 (+ 1 soft tint) |
| Semantic | Danger, warning, success | 1 each, used sparingly |

Rules that matter more than the exact hex values:

- **Never use pure black or pure white.** A near-black canvas (`#1A1A19`) and an off-white ink
  (`#F3F0E8`) reduce glare and make the accent feel warmer.
- **Keep the accent scarce.** If the accent appears on more than roughly 10% of the screen, it
  stops meaning "act here."
- **Use borders for structure.** On dark surfaces, a 1px line at ~10–15% contrast separates regions
  without shadows.
- **Make one shadow.** Define a single floating shadow and use it only for fixed action bars,
  sheets, and menus. Cards get borders, not shadows.
- **Check contrast, not vibes.** Body text should clear 4.5:1 against its surface. Muted text can be
  lower, but never for information the user must read.
- **Semantic color is not decoration.** Danger red is for destructive actions and errors. If it also
  appears in a chart legend, it loses meaning.

A usable dark starter set:

```
canvas      #1A1A19
surface-1   #232321
surface-2   #2D2D2A
ink         #F3F0E8
body        #D8D4CB
muted       #A7A49B
faint       #7E7B73
line        #343430
line-strong #45453F
accent      #D97757
accent-ink  #F0B7A0
accent-soft #35241E
danger      #E2907F
```

For light mode, do not invert the values. Rebuild them: warm off-white canvas, white surfaces,
near-black ink, muted grays, one accent that is slightly darker than the dark-mode version so it
still passes contrast.

### Type

Two families. One display face with personality, used large and rarely. One UI face, used for
everything else. If you cannot license a display face, use a well-set system serif for the hero and
the system sans for the interface.

A six-step scale is enough:

| Role | Size | Line height | Use |
|---|---|---|---|
| Hero | 32–40 | 1.1–1.15 | One line on the home/landing surface |
| Title | 16–18 | 1.25 | Card and screen titles |
| Body | 13–14 | 1.45 | Paragraphs, descriptions |
| UI | 12.5–13.5 | 1.4 | Buttons, list rows, inputs |
| Meta | 11–12 | 1.4 | Counts, timestamps, helper text |
| Micro-label | 10–11 | 1.3 | Uppercase section labels |

Rules:

- **Do not bold everything.** One weight jump per hierarchy level. If the title is bold, the body
  should not be semibold.
- **Use uppercase micro-labels for structure.** Letter-spacing of roughly 0.8–1px, muted color,
  10–11px. They make dense settings screens scannable without adding lines.
- **Left-align body text.** Center only short hero copy and empty-state messages. Centered
  paragraphs are harder to read.
- **Avoid more than three text colors in one card.** Primary, secondary, and a single accent or
  danger is enough.
- **Use tabular numbers for timings, counts, and money** so values do not jitter as they change.
- **Keep line length between 45 and 75 characters.** On tablets and foldables, cap the content width
  instead of stretching it.

### Space and layout

Use a 4px base unit and a short rhythm:

```
4, 8, 12, 16, 18, 22, 28, 36
```

Typical assignments:

- Screen gutter: 16–20px.
- Card padding: 16px.
- Gap between cards: 12–16px.
- Gap inside a row: 8–12px.
- Section separation: 20–28px.
- Max content width: ~560px, centered. Do not let cards run edge-to-edge on a tablet.
- Minimum touch target: 44–48px, even if the visual control is smaller. Use hit slop for icon
  buttons.

A page should have a clear vertical rhythm: header, hero, primary content, secondary content,
footer. If two sections have the same visual weight, merge them.

### Shape and iconography

- **Pick four radii and stop.** For example: 10 (inputs, small rows), 16 (medium cards), 22 (large
  cards), 28 (sheets), plus a pill for buttons and badges.
- **Keep icons outline and consistent.** One icon family, one stroke weight, one size per context.
  Do not mix filled and outline icons in the same row.
- **Give icons a container when they need weight.** A soft-tinted circle behind a 16–20px icon
  reads as a section marker without adding a heading.
- **Never use an icon-only button for an unfamiliar action.** Either add a label, or attach an
  accessibility label and make the icon unambiguous (close, back, settings, search).

### Motion

Motion should explain a state change, not entertain.

- 150–250ms, ease-out for entrances, ease-in for exits.
- Animate opacity and transform, not layout properties.
- One motion per interaction. A card fading in and sliding and scaling is noise.
- Animate the result when data arrives, then stop. Do not loop decorative animation.
- Respect "reduce motion." Replace movement with a short fade.
- Use motion to move focus: scroll to the new result, expand the changed row, reveal the error next
  to the control that caused it.

---

## 2. Build a small component vocabulary

Clean interfaces are repetitive on purpose. Define these once and reuse them:

- **Card** — border, surface, radius, padding, optional title.
- **Section label** — uppercase micro-label with optional action on the right.
- **Primary button** — filled accent, pill, 44–50px min height, one per view.
- **Secondary button** — outline or text, same height, lower emphasis.
- **Icon button** — 36–44px square or circle, hit slop, label.
- **Pill / badge** — short status or model/version metadata, 22–28px tall.
- **Input row** — label, field, helper/error text, optional trailing action.
- **List row** — leading label, value, chevron or control; one row, one concern.
- **State view** — icon, short title, one sentence, one action.
- **Progress row** — spinner plus specific status text, not a bare spinner.

Rules:

- A component should have one job. If it needs four boolean props to cover unrelated cases, split
  it.
- Variants belong in the component; one-off styles do not.
- Every async surface needs a state view. Every destructive action needs a confirmation or undo.
- Keep components under roughly 300 lines. Extract subcomponents when a file becomes hard to scan.

---

## 3. The UX patterns that make it feel smooth

Visual restraint is half the job. The other half is how the app behaves when the network is slow,
the input is wrong, or the user changes their mind.

### One job per screen, one primary action

Write the screen's job as a sentence: "Scan a question and show the answer." If a feature does not
serve that sentence, it belongs in settings, a sheet, or a different screen. A fixed bottom action
bar with one filled primary and one quiet secondary is usually enough.

### Design every state before the happy path

For each asynchronous or input-driven surface, design:

- **Idle** — what the user sees before doing anything. Make the next action obvious.
- **Loading** — specific text for the step that is running. "Reading the image," not "Loading…".
- **Empty** — explain what was not found and what to try next.
- **Error** — say what failed, whether it was the user, the network, or the service, and give one
  recovery action.
- **Missing prerequisite** — e.g., no key, no permission, no account. Link directly to the fix.
- **Partial success** — keep the results that worked and mark the ones that failed. Never collapse
  everything because one item failed.
- **Success** — show the result, and make follow-up actions obvious (copy, retry, edit, clear).

If you only design the success state, the app will feel fragile the first time anything goes wrong.

### Progressive disclosure

Put the common path on the main surface. Put configuration, limits, privacy, and edge-case controls
in settings. Put destructive or irreversible actions behind a confirmation. Do not make users read a
settings screen to complete the main task.

### Feedback and latency

- Show the step that is running, not a generic spinner.
- If a request can take more than a second, show useful intermediate information as it arrives — a
  phase change, a duration, a partial result.
- Disable the control that is busy and mark it busy for assistive tech. Do not silently ignore taps.
- Confirm completed actions with a small, local change: a checkmark, a haptic, a copied label that
  reverts after a moment.
- Never fake progress. If you do not know the percentage, do not show a percentage.
- Show real timings if you have them. Users forgive slow systems more readily when the system is
  honest about them.

### Errors and trust

- Preserve the user's input, image, or selection when a request fails.
- Show the service's own error message when it is meaningful. Do not replace "this model cannot
  serve the request" with "Something went wrong."
- Put the error next to the thing that failed, not in a global toast that disappears.
- Offer the smallest useful recovery: retry the failed item, change the model, edit the input, open
  settings.
- Never log secrets, and never put them in error text.

### Destructive actions and continuity

- Destructive actions get a confirmation with the consequence spelled out.
- If you cannot offer undo, make the action deliberate.
- Restore in-progress work after an app kill or a background trip when the platform allows it.
- Persist preferences immediately; do not make users press Save for a toggle.
- When a screen regains focus or the app resumes, refresh data that can go stale.

### Latency and honesty

Do not claim more than the system knows. If an answer is a choice, show a choice with probabilities
— not a paragraph pretending to explain. If the image stays on the device, say so. If an action
costs money, say so before it runs. Trust is a UX feature.

---

## 4. Accessibility is part of the style, not an afterthought

A clean interface is one that works for more people. Bake these in from the first component:

- **Roles and labels.** Every interactive element gets an accessibility role and a meaningful label.
  Icon-only controls always get a label.
- **States.** Expose disabled, busy, selected, and expanded states. Do not rely on opacity alone.
- **Touch targets.** 44–48px minimum, with hit slop for small icons.
- **Dynamic type.** Let text scale. Use `minHeight` instead of fixed heights on text-bearing
  controls so they grow instead of clipping. Cap font scaling only on compact, fixed-height badges
  where growth would break the layout.
- **Announcements.** When async content arrives or an error appears, announce the state change. A
  silent update is invisible to a screen-reader user.
- **Contrast.** Body text 4.5:1; large text and UI borders 3:1. Do not use color alone to communicate
  status.
- **Reduce motion.** Respect the OS setting; substitute fades for movement.
- **Test with real assistive tech.** TalkBack or VoiceOver, maximum font size, and one-handed use.
  Static review is not enough.

Accessibility constraints often improve the design: they force clearer labels, fewer fixed heights,
and more predictable layouts.

---

## 5. Content and tone

The words are part of the UI. The reference style is plain, specific, and calm.

- Write the action as a verb: "Take a photo," "Save key," "Try again." Not "Submit" or "Proceed."
- Say what happened and what to do next. "Log in to see the model. Wait for the log to finish."
- Keep helper text short. One sentence under a control is usually enough.
- Do not use exclamation marks or marketing language inside the product.
- Do not blame the user. "The image could not be read" is better than "Invalid image."
- Do not promise capabilities the system does not have.
- Use the same word for the same thing everywhere. If it is a "reader," do not call it a "parser" on
  the next screen.

---

## 6. Adapting the style to light mode and other brands

The structure survives a palette change; the atmosphere does not automatically.

- **Light mode:** warm off-white canvas, white surfaces, near-black ink, muted warm grays, borders
  at ~8–12% black. Increase accent contrast slightly.
- **Brand color:** keep one accent, and derive a soft tint for icon containers and selection
  backgrounds. Do not let the brand color leak into body text.
- **Density:** the same spacing scale works for consumer and professional apps; professional tools
  can tighten card padding by 2–4px and reduce the hero size, but should not add more colors.
- **Platform:** the pattern works on iOS, Android, web, and desktop. Swap the typefaces and shadow,
  keep the hierarchy and spacing.
- **Dark mode is not inverted light mode.** Rebuild surfaces as lightness steps, reduce shadow
  reliance, and test on OLED for banding.

---

## 7. A process you can repeat

1. **Write the single job of the screen.** One sentence.
2. **Inventory the content and actions.** What must be visible, what can be hidden, what is
   secondary.
3. **List every state.** Idle, loading, empty, error, missing prerequisite, partial, success. Write
   the copy for each before layout.
4. **Sketch hierarchy, not decoration.** Boxes and text sizes only. If it does not read in
   grayscale, color will not save it.
5. **Define tokens.** Colors, type scale, spacing, radii, one shadow. Put them in one file.
6. **Build primitives.** Card, button, input, row, state view, badge. Review them in isolation.
7. **Assemble one screen.** Use only primitives. Do not invent a one-off style.
8. **Test on a real device.** Small screen, large font, slow network, screen reader. Take screenshots
   at arm's length.
9. **Remove.** Delete one color, one border, one animation, one word from every screen. Clean usually
   means less, not more.
10. **Codify.** Add the pattern to the component library so the next screen inherits it.

A practical first-day starter: 12 color tokens, 6 text styles, 3 spacing steps, 4 radii, 6
components. That is enough to build a surprising amount of product.

---

## 8. Review checklist

Before calling a screen done, run this:

**Hierarchy**

- Can I tell in two seconds what this screen is for?
- Is there exactly one primary action?
- Does the eye land on the result, not the chrome?

**Consistency**

- Are all colors from the token set?
- Are all radii from the radius set?
- Is every gap on the spacing scale?
- Do similar controls look and behave the same?

**States**

- Is there a designed loading, empty, error, and missing-prerequisite state?
- Does a partial failure preserve the successful parts?
- Is there a clear recovery action for every error?

**Accessibility**

- Every control has a label and a role.
- Targets are at least 44px.
- Text survives 200% font scaling without clipping.
- Async results and errors are announced.
- Contrast passes; status is not color-only.

**Motion and feedback**

- Does anything animate that does not need to?
- Is the busy control disabled and marked busy?
- Does the user get confirmation for completed actions?

**Content**

- Is the copy specific and free of jargon?
- Does every error say what happened and what to do?
- Are there any fake controls, placeholder features, or promises the app cannot keep?

**Trust**

- Is cost, privacy, and data use explained where it matters?
- Are destructive actions confirmed?
- Does the app stay honest when something fails?

---

## 9. Anti-patterns that will break the look

- More than one accent color.
- Pure black backgrounds and pure white text.
- A shadow on every card.
- Eight shades of gray for text.
- Mixed radii and mixed icon families.
- Centered body paragraphs.
- A different font size for every section.
- Full-width cards stretched across a tablet.
- A generic "Something went wrong" for every failure.
- Hiding the service's real error message.
- Spinners with no step text.
- Fake progress bars and placeholder controls.
- Modals for things that could be inline.
- Settings leaking into the main task.
- Animating everything.
- Designing only the happy path.

---

## 10. The one-sentence version

Make one thing obvious per screen, use one accent and three text levels, let borders and spacing do
the structure, design every state including failure, and remove one thing from every screen before
you ship it.

If someone follows that and resists the urge to add decoration, they will get this style — or a
close cousin of it — regardless of what kind of app they are building.
