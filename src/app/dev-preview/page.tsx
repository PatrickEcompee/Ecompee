import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Building2, ShieldCheck, UsersRound } from "lucide-react";
import { Card } from "@/frontend/components/ui/card";
import { PreviewLink } from "@/frontend/features/marketing/marketing-page";

const roles = [
  {
    id: "contractor",
    title: "Company Admin",
    description: "Manage the company workspace, subcontractors, workers and team settings.",
    icon: Building2,
  },
  {
    id: "reviewer",
    title: "Staff / Reviewer",
    description: "Review documents, follow expiry dates and check evidence status.",
    icon: ShieldCheck,
  },
  {
    id: "admin",
    title: "Super Admin",
    description: "Preview customer and platform operations with empty workspace data.",
    icon: UsersRound,
  },
];

export default function PreviewChooser() {
  if (process.env.NODE_ENV === "production") return null;
  return (
    <main className="preview-chooser">
      <div className="preview-chooser-brand">
        <Image src="/branding/ecompee-logo.png" alt="ECOMPEE" width={1700} height={400} />
        <PreviewLink />
      </div>
      <p className="eyebrow">Frontend development preview</p>
      <h1>Choose a role to explore</h1>
      <p className="chooser-intro">
        These screens use in-memory data. No authentication, file upload, email,
        billing or backend request is active.
      </p>
      <div className="role-choice-grid">
        {roles.map(({ id, title, description, icon: Icon }) => (
          <Link key={id} href={`/dev-preview/${id}`}>
            <Card className="role-choice-card">
              <span className="card-icon">
                <Icon size={20} />
              </span>
              <h2>{title}</h2>
              <p>{description}</p>
              <span className="subtle-link">
                Open preview <ArrowRight size={14} />
              </span>
            </Card>
          </Link>
        ))}
      </div>
      <p className="chooser-footnote">Role previews are unavailable in production builds.</p>
    </main>
  );
}
