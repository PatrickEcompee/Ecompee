export type StarterRequirement = {
  name: string;
  type: "Insurance" | "Training" | "Qualification" | "Other record";
  noExpiry: boolean;
  renewalMonths?: number;
};

// Editable examples based on the approved ECOMPEE baseline screens, not legal advice.
export const starterTemplates: { trade: string; requirements: StarterRequirement[] }[] = [
  {
    trade: "Electrical",
    requirements: [
      { name: "Public Liability Insurance", type: "Insurance", noExpiry: false, renewalMonths: 12 },
      {
        name: "Employers Liability Insurance",
        type: "Insurance",
        noExpiry: false,
        renewalMonths: 12,
      },
      {
        name: "18th Edition Wiring Regulations",
        type: "Training",
        noExpiry: false,
        renewalMonths: 60,
      },
      { name: "CSCS Card", type: "Training", noExpiry: false, renewalMonths: 60 },
      { name: "Electrical Installation Certificate", type: "Qualification", noExpiry: true },
      { name: "RAMS – Electrical Works", type: "Other record", noExpiry: true },
    ],
  },
  {
    trade: "Roofing",
    requirements: [
      { name: "Public Liability Insurance", type: "Insurance", noExpiry: false, renewalMonths: 12 },
      {
        name: "Working at Height Certificate",
        type: "Training",
        noExpiry: false,
        renewalMonths: 24,
      },
      {
        name: "Roofing Competency Card",
        type: "Qualification",
        noExpiry: false,
        renewalMonths: 12,
      },
      { name: "Asbestos Awareness", type: "Training", noExpiry: false, renewalMonths: 12 },
      { name: "Site Induction Record", type: "Other record", noExpiry: true },
    ],
  },
  {
    trade: "Maintenance",
    requirements: [
      { name: "Public Liability Insurance", type: "Insurance", noExpiry: false, renewalMonths: 12 },
      {
        name: "PAT Testing Certificate",
        type: "Qualification",
        noExpiry: false,
        renewalMonths: 12,
      },
      { name: "Manual Handling Training", type: "Training", noExpiry: false, renewalMonths: 12 },
      { name: "Toolbox Talk Record", type: "Other record", noExpiry: true },
    ],
  },
  {
    trade: "Scaffolding",
    requirements: [
      { name: "Public Liability Insurance", type: "Insurance", noExpiry: false, renewalMonths: 12 },
      {
        name: "Scaffolding Erection Certificate",
        type: "Qualification",
        noExpiry: false,
        renewalMonths: 12,
      },
      { name: "CISRS Card", type: "Training", noExpiry: false, renewalMonths: 12 },
      {
        name: "Harness Inspection Record",
        type: "Other record",
        noExpiry: false,
        renewalMonths: 12,
      },
    ],
  },
  {
    trade: "Groundworks",
    requirements: [
      { name: "Public Liability Insurance", type: "Insurance", noExpiry: false, renewalMonths: 12 },
      {
        name: "Excavator Operator Card",
        type: "Qualification",
        noExpiry: false,
        renewalMonths: 36,
      },
      { name: "Groundworks Competency", type: "Qualification", noExpiry: false, renewalMonths: 12 },
      { name: "HAVS Awareness", type: "Training", noExpiry: false, renewalMonths: 12 },
      { name: "Site Waste Management Plan", type: "Other record", noExpiry: true },
    ],
  },
  {
    trade: "Demolition",
    requirements: [
      { name: "Public Liability Insurance", type: "Insurance", noExpiry: false, renewalMonths: 12 },
      {
        name: "Demolition Competency Card",
        type: "Qualification",
        noExpiry: false,
        renewalMonths: 12,
      },
      { name: "Asbestos Awareness", type: "Training", noExpiry: false, renewalMonths: 12 },
      { name: "Site Waste Management Plan", type: "Other record", noExpiry: true },
    ],
  },
];
