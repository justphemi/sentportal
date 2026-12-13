import type { AdvisorListItem } from "@sentportal/shared";
import type { ClassRow } from "../../../electron/bridge/bridge-types";
import type { SelectOption } from "../../components/select-field";

// the value used in the drop down for "no advisor"
export const noAdvisor = "";

// the choices for one class's advisor: nobody, then every active advisor.
// an advisor who already has another class says which, because choosing
// them moves them here. a deactivated advisor only appears on the class
// they already have, so it still shows correctly.
export function advisorOptions(
  forClass: ClassRow,
  advisors: readonly AdvisorListItem[],
  classes: readonly ClassRow[],
): SelectOption[] {
  const entrySessionOf = new Map(classes.map((row) => [row.id, row.entrySession]));
  const choices = advisors
    .filter((advisor) => advisor.isActive || advisor.id === forClass.advisorId)
    .map((advisor): SelectOption => {
      if (!advisor.isActive) {
        return { value: advisor.id, label: `${advisor.name} (deactivated)` };
      }
      if (advisor.cohortId && advisor.cohortId !== forClass.id) {
        return { value: advisor.id, label: `${advisor.name} (has ${entrySessionOf.get(advisor.cohortId) ?? "another class"})` };
      }
      return { value: advisor.id, label: advisor.name };
    });
  return [{ value: noAdvisor, label: "No advisor" }, ...choices];
}
