import { Route, Routes } from "react-router";
import { BookingConfirmationPage, BookingPage, GuestDetailsPage, HomePage } from "./GuestPages.tsx";
import {
  NewOwnerMeetingTypePage,
  OwnerMeetingTypesPage,
  OwnerMeetingsPage,
} from "./OwnerPages.tsx";

function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/booking" element={<BookingPage />} />
      <Route path="/booking/guest-details" element={<GuestDetailsPage />} />
      <Route path="/booking/confirmation" element={<BookingConfirmationPage />} />
      <Route path="/owner/meetings" element={<OwnerMeetingsPage />} />
      <Route path="/owner/meeting-types" element={<OwnerMeetingTypesPage />} />
      <Route path="/owner/meeting-types/new" element={<NewOwnerMeetingTypePage />} />
    </Routes>
  );
}

export default App;
