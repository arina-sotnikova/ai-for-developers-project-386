import { listSlots as listSlotsWithSdk } from "./generated/sdk.gen.ts";

export const listSlots = (meetingTypeId: string, date: string) =>
  listSlotsWithSdk({ query: { meetingTypeId, date } });
