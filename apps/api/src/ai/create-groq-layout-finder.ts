import { fail, sheetColumnGuessSchema, succeed } from "@sentportal/shared";
import { z } from "zod";
import type { LayoutFinder } from "./layout-finder";
import { layoutPrompt } from "./layout-prompt";

const groqChatUrl = "https://api.groq.com/openai/v1/chat/completions";
// the ai is a helper; the advisor can always set the layout by hand, so
// we don't keep them waiting long
const longestWaitInMs = 30_000;

const groqReplyShape = z.object({
  choices: z.array(z.object({ message: z.object({ content: z.string().nullable() }) })).min(1),
});
const answerShape = z.object({ columns: z.array(sheetColumnGuessSchema).max(200) });

// asks groq. without an api key the ai is off and every request says so.
export function createGroqLayoutFinder(apiKey: string | null, model: string): LayoutFinder {
  if (!apiKey) {
    return async () => fail("ai-not-set-up");
  }
  return async (titleRows) => {
    try {
      const response = await fetch(groqChatUrl, {
        method: "POST",
        headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
        body: JSON.stringify({
          model,
          temperature: 0,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: layoutPrompt },
            { role: "user", content: titleRows },
          ],
        }),
        signal: AbortSignal.timeout(longestWaitInMs),
      });
      if (!response.ok) {
        // the reason goes to the server log only
        console.error("groq refused the layout request:", response.status, (await response.text()).slice(0, 300));
        return fail("ai-unavailable");
      }
      const reply = groqReplyShape.safeParse(await response.json());
      const content = reply.success ? reply.data.choices[0]?.message.content : null;
      const answer = content ? answerShape.safeParse(JSON.parse(content)) : null;
      if (!answer?.success) {
        console.error("groq's layout answer wasn't in the expected shape");
        return fail("ai-unavailable");
      }
      return succeed(answer.data.columns);
    } catch (error) {
      console.error("could not reach groq:", error instanceof Error ? error.message : error);
      return fail("ai-unavailable");
    }
  };
}
