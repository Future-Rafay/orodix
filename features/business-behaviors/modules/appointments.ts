import {
  behaviorLabel,
  type BusinessBehaviorModule,
} from "@/features/business-behaviors/types";

export const appointmentsBehaviorModule = {
  key: "appointments",
  labels: behaviorLabel("Appointments", "Termine", "Rendez-vous"),
  descriptions: behaviorLabel(
    "Prompts for appointment, staff member, service duration, and future calendar allocation.",
    "Fragt Termin, Mitarbeitende, Servicedauer und kuenftige Kalenderzuordnung ab.",
    "Demande rendez-vous, membre du personnel, duree de service et future allocation calendrier.",
  ),
  supportedIndustries: ["salon", "beauty", "clinic", "laundry", "gym", "service-business"],
  itemBehaviorFields: [
    {
      key: "appointment_required",
      label: behaviorLabel("Appointment required", "Termin erforderlich", "Rendez-vous requis"),
      fieldType: "boolean",
    },
    {
      key: "service_duration_minutes",
      label: behaviorLabel("Service duration", "Servicedauer", "Duree du service"),
      fieldType: "duration",
    },
    {
      key: "staff_commission_rate",
      label: behaviorLabel("Staff commission", "Mitarbeiterprovision", "Commission personnel"),
      fieldType: "number",
    },
  ],
  posHooks: {
    beforeAddToCart: ["prompt_appointment_slot"],
    afterAddToCart: ["reserve_staff_time"],
    beforePayment: ["validate_appointment_required"],
  },
  reportKeys: ["appointment_sales", "staff_commission", "service_utilization"],
  configSchema: {
    version: 1,
    fields: [
      {
        key: "allowWalkIns",
        label: behaviorLabel("Allow walk-ins", "Walk-ins erlauben", "Autoriser sans rendez-vous"),
        fieldType: "boolean",
        defaultValue: true,
      },
    ],
  },
} satisfies BusinessBehaviorModule;
