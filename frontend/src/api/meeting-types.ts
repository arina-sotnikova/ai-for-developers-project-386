import { client } from "./generated/client.gen.ts";
import {
  createMeetingType as createMeetingTypeWithSdk,
  listMeetingTypes as listMeetingTypesWithSdk,
} from "./generated/sdk.gen.ts";
import type { CreateMeetingTypeRequest } from "./generated/types.gen.ts";

client.setConfig({ baseUrl: "" });

export const listMeetingTypes = () => listMeetingTypesWithSdk();

export const createMeetingType = (body: CreateMeetingTypeRequest) =>
  createMeetingTypeWithSdk({ body });
