import { resolve } from "node:path";
import mongoose, { Types } from "mongoose";
import { config as loadDotEnv } from "dotenv";

loadDotEnv({ path: resolve(process.cwd(), ".env.local") });

const industries = new Set(["construction", "manufacturing", "healthcare"]);
type LegacyTemplate = {
  _id: Types.ObjectId;
  organizationId?: Types.ObjectId;
  trade?: string;
  requirements?: Array<{
    _id?: Types.ObjectId;
    name?: string;
    type?: string;
    scope?: "company" | "worker";
    industry?: string;
  }>;
  isStarter?: boolean;
  active?: boolean;
  updatedBy?: Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
};

function normalizeIndustry(value: unknown) {
  return typeof value === "string" && industries.has(value) ? value : "construction";
}

function normalizeRequirement(row: NonNullable<LegacyTemplate["requirements"]>[number]) {
  return {
    _id: row._id ?? new Types.ObjectId(),
    name: String(row.name ?? "").trim(),
    scope:
      row.scope ??
      (row.type === "Insurance" || row.type === "Other record" ? "company" : "worker"),
  };
}

async function dropLegacyIndexes(collectionName: string) {
  const database = mongoose.connection.db!;
  if (!(await database.listCollections({ name: collectionName }).hasNext())) return;
  const collection = database.collection(collectionName);
  const indexes = await collection.indexes();
  for (const index of indexes) {
    if (
      index.name !== "_id_" &&
      index.unique &&
      index.key &&
      ("normalizedTrade" in index.key || "industry" in index.key)
    )
      await collection.dropIndex(index.name!);
  }
}

async function migrateTemplates(
  collectionName: string,
  tenantOwned: boolean,
  platformOwned = false,
) {
  const collection = mongoose.connection.db!.collection<LegacyTemplate>(collectionName);
  const sources = await collection.find({ trade: { $exists: true } }).toArray();
  const grouped = new Map<string, { industry: string; organizationId?: Types.ObjectId; rows: LegacyTemplate[] }>();

  for (const source of sources) {
    if (tenantOwned && !source.organizationId)
      throw new Error(`Legacy tenant template ${source._id} has no organization ID.`);
    for (const row of source.requirements ?? []) {
      const industry = normalizeIndustry(row.industry);
      const key = `${tenantOwned ? source.organizationId?.toString() : "platform"}:${industry}`;
      const group = grouped.get(key) ?? {
        industry,
        ...(tenantOwned && source.organizationId ? { organizationId: source.organizationId } : {}),
        rows: [],
      };
      group.rows.push({ ...source, requirements: [row] });
      grouped.set(key, group);
    }
    if (!(source.requirements?.length)) {
      const industry = "construction";
      const key = `${tenantOwned ? source.organizationId?.toString() : "platform"}:${industry}`;
      const group = grouped.get(key) ?? {
        industry,
        ...(tenantOwned && source.organizationId ? { organizationId: source.organizationId } : {}),
        rows: [],
      };
      group.rows.push({ ...source, requirements: [] });
      grouped.set(key, group);
    }
  }

  for (const group of grouped.values()) {
    const filter = tenantOwned
      ? { organizationId: group.organizationId!, industry: group.industry }
      : { industry: group.industry };
    const current = await collection.findOne(filter);
    const merged = new Map<string, ReturnType<typeof normalizeRequirement>>();
    for (const item of current?.requirements ?? []) {
      const normalized = normalizeRequirement(item);
      merged.set(normalized._id.toString(), normalized);
    }
    for (const source of group.rows) {
      for (const item of source.requirements ?? []) {
        const normalized = normalizeRequirement(item);
        merged.set(normalized._id.toString(), normalized);
      }
    }
    const mostRecent = group.rows.toSorted((a, b) =>
      (b.updatedAt?.getTime() ?? 0) - (a.updatedAt?.getTime() ?? 0),
    )[0];
    const values = {
      ...(tenantOwned ? { organizationId: group.organizationId } : {}),
      industry: group.industry,
      requirements: [...merged.values()],
      updatedBy: mostRecent?.updatedBy ?? current?.updatedBy,
      ...(tenantOwned
        ? {
            isStarter: Boolean(
              (current?.isStarter ?? group.rows[0]?.isStarter) &&
                group.rows.every((row) => row.isStarter),
            ),
          }
        : {}),
      ...(platformOwned ? { active: group.rows.some((row) => row.active !== false) } : {}),
      updatedAt: new Date(),
    };
    await collection.updateOne(filter, { $set: values }, { upsert: true });
  }

  const deleted = await collection.deleteMany({ trade: { $exists: true } });
  console.log(`${collectionName}: merged ${sources.length} legacy templates; removed ${deleted.deletedCount} old grouping records.`);
}

async function main() {
  if (process.env.MIGRATE_TRADE_TO_INDUSTRY !== "CONFIRM")
    throw new Error("Set MIGRATE_TRADE_TO_INDUSTRY=CONFIRM after taking a database backup.");
  const { connectDatabase } = await import("../src/backend/database/mongoose");
  await connectDatabase();
  await dropLegacyIndexes("requirementtemplates");
  await dropLegacyIndexes("platformrequirementtemplates");

  const database = mongoose.connection.db!;
  const [companies, workers] = await Promise.all([
    database.collection("subcontractors").updateMany(
      { trade: { $exists: true }, industry: { $exists: false } },
      { $set: { industry: "construction" }, $unset: { trade: "" } },
    ),
    database.collection("workers").updateMany(
      { trade: { $exists: true }, industry: { $exists: false } },
      { $set: { industry: "construction" }, $unset: { trade: "" } },
    ),
  ]);
  await Promise.all([
    database.collection("subcontractors").updateMany(
      { trade: { $exists: true }, industry: { $exists: true } },
      { $unset: { trade: "" } },
    ),
    database.collection("workers").updateMany(
      { trade: { $exists: true }, industry: { $exists: true } },
      { $unset: { trade: "" } },
    ),
  ]);
  console.log(`Subcontractors classified as construction: ${companies.modifiedCount}.`);
  console.log(`Workers classified as construction: ${workers.modifiedCount}.`);

  await migrateTemplates("platformrequirementtemplates", false, true);
  await migrateTemplates("requirementtemplates", true);

  const evidence = database.collection("evidencemetadatas");
  const records = await evidence.find({}).toArray();
  for (const record of records) {
    const ownerCollection = record.ownerType === "worker" ? "workers" : "subcontractors";
    const ownerId = record.ownerType === "worker" ? record.workerId : record.subcontractorId;
    const owner = ownerId ? await database.collection(ownerCollection).findOne({ _id: ownerId }) : null;
    await evidence.updateOne(
      { _id: record._id },
      {
        $set: { industry: normalizeIndustry(owner?.industry) },
        $unset: { requirementType: "", industryLabel: "" },
      },
    );
  }
  console.log(`Evidence metadata updated: ${records.length}.`);
  await database.collection("requirementtemplates").createIndex(
    { organizationId: 1, industry: 1 },
    { unique: true },
  );
  await database.collection("platformrequirementtemplates").createIndex(
    { industry: 1 },
    { unique: true },
  );
  console.log("Migration and industry unique indexes finished successfully.");
}

main()
  .catch((error: unknown) => {
    console.error("Industry migration failed. Review the database state before retrying.", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
