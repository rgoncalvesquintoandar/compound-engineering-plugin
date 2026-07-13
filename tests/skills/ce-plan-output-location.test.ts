import { readFileSync } from "fs"
import path from "path"
import { describe, expect, test } from "bun:test"

const SKILL_PATH = path.join(process.cwd(), "skills/ce-plan/SKILL.md")
const SKILL_BODY = readFileSync(SKILL_PATH, "utf8")

const CONFIG_TEMPLATE_PATH = path.join(
  process.cwd(),
  "skills/ce-setup/references/config-template.yaml",
)
const CONFIG_TEMPLATE_BODY = readFileSync(CONFIG_TEMPLATE_PATH, "utf8")

const PLAN_HANDOFF_PATH = path.join(
  process.cwd(),
  "skills/ce-plan/references/plan-handoff.md",
)
const UNIVERSAL_PLANNING_PATH = path.join(
  process.cwd(),
  "skills/ce-plan/references/universal-planning.md",
)
const APPROACH_ALTITUDE_PATH = path.join(
  process.cwd(),
  "skills/ce-plan/references/approach-altitude.md",
)

// Regression guard for the `plan_output_dir` location-override mechanism.
// Mirrors ce-plan-output-mode.test.ts's structure: the resolution phase must
// be inline (cached in SKILL.md, not deferred to a reference), name every
// precedence tier including the new global config file, and every downstream
// consumer (resume search, superseded-sibling detection, NNN sequencing, the
// write path, cross-repo re-resolution) must key off the resolved `PLAN_DIR`
// rather than a literal `docs/plans/` string.
describe("ce-plan output location (PLAN_DIR)", () => {
  test("SKILL.md contains an inline Resolve Plan Output Location phase", () => {
    const phaseStart = SKILL_BODY.indexOf("Resolve Plan Output Location")
    expect(
      phaseStart,
      "ce-plan SKILL.md must contain an inline 'Resolve Plan Output Location' phase that establishes PLAN_DIR before Phase 0.1 searches for existing work.",
    ).toBeGreaterThan(-1)
  })

  test("PLAN_DIR precedence names all five tiers plus cross-repo re-resolution", () => {
    const phaseStart = SKILL_BODY.indexOf("Resolve Plan Output Location")
    const phaseRegion = SKILL_BODY.slice(phaseStart, phaseStart + 3000)

    expect(
      /in-prompt request/i.test(phaseRegion),
      "PLAN_DIR precedence must name the in-prompt request tier.",
    ).toBe(true)
    expect(
      /user-stated preference/i.test(phaseRegion),
      "PLAN_DIR precedence must name the user-stated-preference tier.",
    ).toBe(true)
    expect(
      /repo config/i.test(phaseRegion),
      "PLAN_DIR precedence must name the repo-config tier.",
    ).toBe(true)
    expect(
      /global config/i.test(phaseRegion),
      "PLAN_DIR precedence must name the new global-config tier.",
    ).toBe(true)
    expect(
      /plan_output_dir/.test(phaseRegion),
      "PLAN_DIR resolution must name the `plan_output_dir` config key.",
    ).toBe(true)
    expect(
      /~\/\.compound-engineering\/config\.yaml/.test(phaseRegion),
      "PLAN_DIR resolution must name the global config file path `~/.compound-engineering/config.yaml`.",
    ).toBe(true)
    expect(
      /docs\/plans/.test(phaseRegion),
      "PLAN_DIR resolution must state the default (`docs/plans`) so the fallback is documented.",
    ).toBe(true)
    // Repo config must win over global — same "more specific wins" rule as
    // the output-format precedence — otherwise this repo's own pin back to
    // docs/plans would not take effect.
    const repoIdx = phaseRegion.search(/repo config/i)
    const globalIdx = phaseRegion.search(/global config/i)
    expect(
      repoIdx > -1 && globalIdx > -1 && repoIdx < globalIdx,
      "Repo config must be listed before global config in the precedence — a repo-level override must win over the global default.",
    ).toBe(true)
    expect(
      /cross-repo re-resolution/i.test(phaseRegion) ||
        /re-resolve/i.test(SKILL_BODY),
      "PLAN_DIR resolution must address cross-repo re-resolution — Phase 0.4's bug-shaped route-out can redirect output to a different repo, and PLAN_DIR must be re-resolved against that repo's own config, not carried over from the invoking repo.",
    ).toBe(true)
  })

  test("location resolution does not open or search instruction files for a stated preference", () => {
    const phaseStart = SKILL_BODY.indexOf("Resolve Plan Output Location")
    const phaseRegion = SKILL_BODY.slice(phaseStart, phaseStart + 3000)
    expect(
      /do not open or search instruction files/i.test(phaseRegion),
      "The user-stated-preference tier must act on context only, matching the same rule used for output-format resolution.",
    ).toBe(true)
  })

  test("resume and source-resolution search PLAN_DIR, not a literal docs/plans/ string", () => {
    const resumePhaseStart = SKILL_BODY.indexOf(
      "#### 0.1 Resume Existing Plan Work When Appropriate",
    )
    expect(resumePhaseStart).toBeGreaterThan(-1)
    const resumeRegion = SKILL_BODY.slice(resumePhaseStart, resumePhaseStart + 1200)
    expect(
      /PLAN_DIR/.test(resumeRegion),
      "Phase 0.1 resume detection must search PLAN_DIR, not a hardcoded docs/plans/ path.",
    ).toBe(true)

    const sourcePhaseStart = SKILL_BODY.indexOf("#### 0.2 Find Upstream Product Contract")
    expect(sourcePhaseStart).toBeGreaterThan(-1)
    const sourceRegion = SKILL_BODY.slice(sourcePhaseStart, sourcePhaseStart + 2000)
    expect(
      /PLAN_DIR/.test(sourceRegion),
      "Phase 0.2 source resolution (explicit-path handling and requirements-only search) must reference PLAN_DIR.",
    ).toBe(true)
  })

  test("write phase creates PLAN_DIR and derives NNN sequencing from it", () => {
    const writeIdx = SKILL_BODY.indexOf("#### 3.1 Title and File Naming")
    expect(writeIdx).toBeGreaterThan(-1)
    const writeRegion = SKILL_BODY.slice(writeIdx, writeIdx + 800)
    expect(/PLAN_DIR/.test(writeRegion)).toBe(true)

    const phase52Idx = SKILL_BODY.indexOf("#### 5.2 Write Plan File")
    expect(phase52Idx).toBeGreaterThan(-1)
    const phase52Region = SKILL_BODY.slice(phase52Idx, phase52Idx + 1500)
    expect(
      /PLAN_DIR/.test(phase52Region),
      "Phase 5.2 write instructions and NNN sequence derivation must reference PLAN_DIR, not a hardcoded docs/plans/ path.",
    ).toBe(true)
  })

  test("config-template.yaml documents plan_output_dir and the global config tier", () => {
    expect(CONFIG_TEMPLATE_BODY).toContain("plan_output_dir")
    expect(CONFIG_TEMPLATE_BODY).toContain("~/.compound-engineering/config.yaml")
  })

  test("reference files describing plan location point at PLAN_DIR", () => {
    const planHandoff = readFileSync(PLAN_HANDOFF_PATH, "utf8")
    expect(
      /PLAN_DIR/.test(planHandoff),
      "plan-handoff.md's Publish-to-Proof source-file line must reference PLAN_DIR, not a hardcoded docs/plans/ path.",
    ).toBe(true)

    const universalPlanning = readFileSync(UNIVERSAL_PLANNING_PATH, "utf8")
    expect(
      /PLAN_DIR/.test(universalPlanning),
      "universal-planning.md's 'Save to disk' menu must offer PLAN_DIR (existence-conditional), not a hardcoded docs/plans/ path.",
    ).toBe(true)

    const approachAltitude = readFileSync(APPROACH_ALTITUDE_PATH, "utf8")
    expect(
      /PLAN_DIR/.test(approachAltitude),
      "approach-altitude.md's persist steps must reference PLAN_DIR.",
    ).toBe(true)
  })

  test("cross-repo target-repo selection prose is untouched (orthogonal axis)", () => {
    // The cross-repo bug-shaped route-out decides WHICH repo to operate in;
    // that decision must remain independent of PLAN_DIR, which only decides
    // WHERE within (or outside) the already-selected repo the plan lands.
    const idx = SKILL_BODY.indexOf("When the bug is at another local path")
    expect(idx).toBeGreaterThan(-1)
    const region = SKILL_BODY.slice(idx, idx + 1200)
    expect(
      /Announce the target explicitly/i.test(region),
      "The cross-repo announcement requirement must still be present — location resolution must not silently drop the discoverability guarantee.",
    ).toBe(true)
  })
})
