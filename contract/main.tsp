import "@typespec/http";
import "@typespec/openapi";
import "@typespec/openapi3";

using TypeSpec.Http;
using TypeSpec.OpenAPI;

@service(#{ title: "Booking API" })
@server("http://localhost:3000", "Booking API")
namespace BookingApi;

model MeetingType {
  @format("uuid")
  id: string;
  name: string;
  description: string;
  durationMinutes: 15 | 30 | 45 | 60;
}

model CreateMeetingTypeRequest {
  @minLength(1)
  @pattern(".*\\S.*")
  name: string;
  @minLength(1)
  @pattern(".*\\S.*")
  description: string;
  durationMinutes: 15 | 30 | 45 | 60;
}

model TimeSlot {
  startsAt: utcDateTime;
  endsAt: utcDateTime;
}

model Guest {
  @minLength(1)
  @pattern(".*\\S.*")
  name: string;
  @format("email")
  email: string;
}

model Booking {
  @format("uuid")
  id: string;
  @format("uuid")
  meetingTypeId: string;
  startsAt: utcDateTime;
  endsAt: utcDateTime;
  guest: Guest;
}

model CreateBookingRequest {
  @format("uuid")
  meetingTypeId: string;
  startsAt: utcDateTime;
  guest: Guest;
}

model ValidationError {
  error: {
    code: "VALIDATION_ERROR";
    message: string;
  };
}

model NotFoundError {
  error: {
    code: "MEETING_TYPE_NOT_FOUND";
    message: string;
  };
}

model BookingConflictError {
  error: {
    code: "BOOKING_CONFLICT";
    message: string;
  };
}

@route("/api/bookings")
namespace Bookings {
  @post
  @operationId("createBooking")
  op create(@body request: CreateBookingRequest):
    | {
        @statusCode _: 201;
        @body booking: Booking;
      }
    | {
        @statusCode _: 400;
        @body error: ValidationError;
      }
    | {
        @statusCode _: 404;
        @body error: NotFoundError;
      }
    | {
        @statusCode _: 409;
        @body error: BookingConflictError;
      };
}

@route("/api/meeting-types")
namespace MeetingTypes {
  @get
  @operationId("listMeetingTypes")
  op list(): {
    @statusCode _: 200;
    @body items: MeetingType[];
  };

  @post
  @operationId("createMeetingType")
  op create(@body request: CreateMeetingTypeRequest):
    | {
        @statusCode _: 201;
        @body meetingType: MeetingType;
      }
    | {
        @statusCode _: 400;
        @body error: ValidationError;
  };
}

@route("/api/slots")
namespace Slots {
  @get
  @operationId("listSlots")
  op list(
    @query
    @format("uuid")
    meetingTypeId: string,
    @query
    @format("date")
    date: string,
  ):
    | {
        @statusCode _: 200;
        @body slots: TimeSlot[];
      }
      | {
        @statusCode _: 404;
        @body error: NotFoundError;
      }
    | {
        @statusCode _: 400;
        @body error: ValidationError;
      };
}

@route("/api/owner/meetings")
namespace OwnerMeetings {
  @get
  @operationId("listOwnerMeetings")
  op list(): {
    @statusCode _: 200;
    @body meetings: Booking[];
  };
}
