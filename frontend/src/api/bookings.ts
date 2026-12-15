import { createBooking as createBookingWithSdk } from "./generated/sdk.gen.ts";
import type { CreateBookingRequest } from "./generated/types.gen.ts";

export const createBooking = (body: CreateBookingRequest) => createBookingWithSdk({ body });
