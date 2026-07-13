import { readFileSync } from "fs"
import path from "path"
import { describe, expect, test } from "bun:test"

const SKILL_PATH = path.join(process.cwd(), "skills/ce-brainstorm/SKILL.md")
const SKILL_BODY = readFileSync(SKILL_PATH, "utf8")

const CONFIG_TEMPLATE_PATH = path.join(
  process.cwd(),
  "skills/ce-setup/references/config-template.yaml",
)
const CONFIG_TEMPLATE_BODY = readFileSync(CONFIG_TEMPLATE_PATH, "utf8")

const HANDOFF_PATH = path.join(
  process.cwd(),
  "skills/ce-brainstorm/references/handoff.md",
)
const BRAINSTORM_SECTIONS_PATH = path.join(
  process.cwd(),
  "skills/ce-brainstorm/references/brainstorm-sections.md",
)

// Mirror of tests/skills/ce-plan-output-location.test.ts. ce-brainstorm gains
// the same PLAN_DIR resolution (config key `brainstorm_output_dir` instead of
// `plan_output_dir`), since both skills read/write the same unified-plan
// artifact and must resolve to the same directory for resume/handoff to work.
describe("ce-brainstorm output location (PLAN_DIR)", () => {
  test("SKILL.md contains an inline Resolve Plan Output Location phase", () => {
    const phaseStart = SKILL_BODY.indexOf("Resolve Plan Output Location")
    expect(
      phaseStart,
      "ce-brainstorm SKILL.md must contain an inline 'Resolve Plan Output Location' phase that establishes PLAN_DIR before Phase 0.1 searches for existing work.",
    ).toBeGreaterThan(-1)
  })

  test("PLAN_DIR precedence names all tiers, the brainstorm-specific config key, and the global config path", () => {
    const phaseStart = SKILL_BODY.indexOf("Resolve Plan Output Location")
    const phaseRegion = SKILL_BODY.slice(phaseStart, phaseStart + 3000)

    expect(/in-prompt request/i.test(phaseRegion)).toBe(true)
    expect(/user-stated preference/i.test(phaseRegion)).toBe(true)
    expect(/repo config/i.test(phaseRegion)).toBe(true)
    expect(/global config/i.test(phaseRegion)).toBe(true)
    expect(
      /brainstorm_output_dir/.test(phaseRegion),
      "PLAN_DIR resolution must name the `brainstorm_output_dir` config key (distinct from ce-plan's `plan_output_dir`, mirroring the existing brainstorm_output/plan_output split).",
    ).toBe(true)
    expect(
      /~\/\.compound-engineering\/config\.yaml/.test(phaseRegion),
      "PLAN_DIR resolution must name the global config file path `~/.compound-engineering/config.yaml`.",
    ).toBe(true)
    expect(/docs\/plans/.test(phaseRegion)).toBe(true)

    const repoIdx = phaseRegion.search(/repo config/i)
    const globalIdx = phaseRegion.search(/global config/i)
    expect(
      repoIdx > -1 && globalIdx > -1 && repoIdx < globalIdx,
      "Repo config must be listed before global config in the precedence — a repo-level override must win over the global default.",
    ).toBe(true)
  })

  test("location resolution does not open or search instruction files for a stated preference", () => {
    const phaseStart = SKILL_BODY.indexOf("Resolve Plan Output Location")
    const phaseRegion = SKILL_BODY.slice(phaseStart, phaseStart + 3000)
    expect(/do not open or search instruction files/i.test(phaseRegion)).toBe(true)
  })

  test("resume detection and Phase 3 write reference PLAN_DIR, not a literal docs/plans/ string", () => {
    const resumePhaseStart = SKILL_BODY.indexOf(
      "#### 0.1 Resume Existing Work When Appropriate",
    )
    expect(resumePhaseStart).toBeGreaterThan(-1)
    const resumeRegion = SKILL_BODY.slice(resumePhaseStart, resumePhaseStart + 800)
    expect(
      /PLAN_DIR/.test(resumeRegion),
      "Phase 0.1 resume detection must search PLAN_DIR, not a hardcoded docs/plans/ path.",
    ).toBe(true)

    const writeIdx = SKILL_BODY.indexOf("Write to `PLAN_DIR")
    expect(
      writeIdx,
      "Phase 3 write instruction must write to PLAN_DIR.",
    ).toBeGreaterThan(-1)
  })

  test("brainstorm-writes-under-docs/plans test compatibility: literal filename substring survives as the documented default", () => {
    // Regression guard for tests/skills/unified-plan-artifact-contract.test.ts,
    // which asserts the literal substring
    // "docs/plans/YYYY-MM-DD-NNN-<type>-<topic>-plan" is present in both
    // brainstorm-sections.md and SKILL.md as the documented default filename
    // pattern. PLAN_DIR must not replace this substring outright.
    expect(SKILL_BODY).toContain("docs/plans/YYYY-MM-DD-NNN-<type>-<topic>-plan")
    const sections = readFileSync(BRAINSTORM_SECTIONS_PATH, "utf8")
    expect(sections).toContain("docs/plans/YYYY-MM-DD-NNN-<type>-<topic>-plan")
  })

  test("config-template.yaml documents brainstorm_output_dir and the global config tier", () => {
    expect(CONFIG_TEMPLATE_BODY).toContain("brainstorm_output_dir")
    expect(CONFIG_TEMPLATE_BODY).toContain("~/.compound-engineering/config.yaml")
  })

  test("handoff.md's Publish-to-Proof source file references PLAN_DIR", () => {
    const handoff = readFileSync(HANDOFF_PATH, "utf8")
    expect(
      /PLAN_DIR/.test(handoff),
      "handoff.md's Publish-to-Proof source-file line must reference PLAN_DIR, not a hardcoded docs/plans/ path.",
    ).toBe(true)
  })
})
