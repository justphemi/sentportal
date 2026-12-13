import { fail, succeed } from "@sentportal/shared";
import { callApi } from "../main/call-api";
import { handleBridgeCall, isText } from "./handle-bridge-call";

// the hod's list of class advisors: add, correct, deactivate, reactivate.
// names and emails go to the server as typed; it checks and encrypts them
// with the server key, because it needs the email to send login codes.
export function registerAdvisorHandlers(): void {
  handleBridgeCall("advisors.list", async () => {
    const reply = await callApi("listAdvisors", {});
    return reply.ok ? succeed(reply.value.advisors) : reply;
  });

  handleBridgeCall("advisors.add", async (email: unknown, name: unknown) => {
    if (!isText(email, 254) || !isText(name, 120) || name.trim() === "") {
      return fail("invalid-request");
    }
    const reply = await callApi("addAdvisor", { email, name });
    return reply.ok ? succeed(true) : reply;
  });

  handleBridgeCall("advisors.change", async (advisorId: unknown, email: unknown, name: unknown) => {
    if (!isText(advisorId, 100) || !isText(email, 254) || !isText(name, 120) || name.trim() === "") {
      return fail("invalid-request");
    }
    const reply = await callApi("changeAdvisor", { advisorId, email, name });
    return reply.ok ? succeed(true) : reply;
  });

  handleBridgeCall("advisors.setActive", async (advisorId: unknown, isActive: unknown) => {
    if (!isText(advisorId, 100) || typeof isActive !== "boolean") {
      return fail("invalid-request");
    }
    const reply = await callApi("setAdvisorActive", { advisorId, isActive });
    return reply.ok ? succeed(true) : reply;
  });
}
