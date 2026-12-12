import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ModalDialog, ResponsiveTable, SectionHeader, StatusBadge } from "@helmguard/ui";
import { CheckCircleIcon, EyeIcon, HardHatIcon, PlusCircleIcon } from "@/azzet-kit";
import { AppShell } from "@/components/AppShell";
import { useSiteData } from "@/lib/site-data-context";

const WorkerFormSchema = z.object({
  workerId: z.string().min(3, "Worker ID required"),
  fullName: z.string().min(2, "Full name required"),
  employeeCode: z.string().min(2, "Employee code required"),
  roleTitle: z.string().min(2, "Role title required"),
  trade: z.string().min(2, "Trade required"),
  assignedDeviceId: z.string().optional(),
  status: z.enum(["active", "inactive", "suspended"]),
});
type WorkerFormValues = z.infer<typeof WorkerFormSchema>;

export function WorkersPage() {
  const { site, workers, devices, upsertWorker } = useSiteData();
  const [modalOpen, setModalOpen] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<WorkerFormValues>({
    resolver: zodResolver(WorkerFormSchema),
    defaultValues: {
      workerId: "",
      fullName: "",
      employeeCode: "",
      roleTitle: "",
      trade: "General Construction",
      assignedDeviceId: "",
      status: "active",
    },
  });

  const onSubmit = async (values: WorkerFormValues) => {
    await upsertWorker({
      workerId: values.workerId.trim(),
      fullName: values.fullName.trim(),
      employeeCode: values.employeeCode.trim(),
      roleTitle: values.roleTitle.trim(),
      trade: values.trade.trim(),
      assignedDeviceId: values.assignedDeviceId?.trim() || null,
      status: values.status,
    });
    reset();
    setModalOpen(false);
  };

  return (
    <AppShell allowedRoles={["admin"]} breadcrumb="Workers">
      <SectionHeader
        title="Site Workers"
        subtitle={`Workers assigned exclusively to ${site?.name ?? ""} (${site?.siteId ?? ""})`}
        action={
          <button
            type="button"
            className="hg-btn hg-btn-primary"
            onClick={() => {
              reset({
                workerId: `wrk-${site?.siteId?.replace("site-", "") ?? "site"}-${String(workers.length + 1).padStart(2, "0")}`,
                fullName: "",
                employeeCode: "",
                roleTitle: "",
                trade: "General Construction",
                assignedDeviceId: "",
                status: "active",
              });
              setModalOpen(true);
            }}
          >
            <PlusCircleIcon size={20} animate="hover" motion="playful-elastic" sound />
            <span>Add Worker</span>
          </button>
        }
      />

      <ResponsiveTable
        caption="Site worker roster"
        rows={workers}
        rowKey={(w) => w.workerId}
        columns={[
          {
            key: "name",
            header: "Worker",
            isRowHeader: true,
            render: (w) => (
              <Link to={`/workers/${w.workerId}`} style={{ color: "var(--hg-text)", fontWeight: 600, textDecoration: "none" }}>
                {w.fullName}
              </Link>
            ),
          },
          { key: "code", header: "Code", render: (w) => <code className="hg-tabular">{w.employeeCode}</code> },
          { key: "role", header: "Role / Trade", render: (w) => `${w.roleTitle} · ${w.trade}` },
          {
            key: "device",
            header: "Helmet",
            render: (w) => {
              const dev = devices.find((d) => d.deviceId === w.assignedDeviceId);
              return dev ? <code>{dev.serialNumber}</code> : "Unassigned";
            },
          },
          {
            key: "status",
            header: "Status",
            render: (w) => <StatusBadge dot tone={w.status === "active" ? "success" : "warning"}>{w.status}</StatusBadge>,
          },
          {
            key: "view",
            header: "Profile",
            render: (w) => (
              <Link to={`/workers/${w.workerId}`} className="hg-btn hg-btn-secondary">
                <EyeIcon size={18} animate="hover" motion="playful-elastic" />
                <span>Inspect</span>
              </Link>
            ),
          },
        ]}
      />

      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add Site Worker"
        description={`Permanently scoped to site ${site?.siteId ?? ""}.`}
        headerBadge={<HardHatIcon size={28} animate="hover" motion="playful-elastic" />}
      >
        <form onSubmit={handleSubmit(onSubmit)} style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
          <div>
            <label htmlFor="w-id" style={{ display: "block", fontSize: "var(--hg-text-xs)", fontWeight: 600 }}>Worker ID</label>
            <input id="w-id" className="hg-input" {...register("workerId")} />
            {errors.workerId && <span style={{ color: "var(--hg-danger)", fontSize: "var(--hg-text-xs)" }}>{errors.workerId.message}</span>}
          </div>
          <div>
            <label htmlFor="w-name" style={{ display: "block", fontSize: "var(--hg-text-xs)", fontWeight: 600 }}>Full Name</label>
            <input id="w-name" className="hg-input" autoFocus {...register("fullName")} />
            {errors.fullName && <span style={{ color: "var(--hg-danger)", fontSize: "var(--hg-text-xs)" }}>{errors.fullName.message}</span>}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.65rem" }}>
            <div>
              <label htmlFor="w-code" style={{ display: "block", fontSize: "var(--hg-text-xs)", fontWeight: 600 }}>Employee Code</label>
              <input id="w-code" className="hg-input" {...register("employeeCode")} />
            </div>
            <div>
              <label htmlFor="w-status" style={{ display: "block", fontSize: "var(--hg-text-xs)", fontWeight: 600 }}>Status</label>
              <select id="w-status" className="hg-select" {...register("status")}>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="suspended">Suspended</option>
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="w-role" style={{ display: "block", fontSize: "var(--hg-text-xs)", fontWeight: 600 }}>Role Title</label>
            <input id="w-role" className="hg-input" {...register("roleTitle")} />
          </div>
          <div>
            <label htmlFor="w-trade" style={{ display: "block", fontSize: "var(--hg-text-xs)", fontWeight: 600 }}>Trade</label>
            <input id="w-trade" className="hg-input" {...register("trade")} />
          </div>
          <div>
            <label htmlFor="w-dev" style={{ display: "block", fontSize: "var(--hg-text-xs)", fontWeight: 600 }}>Assigned Helmet</label>
            <select id="w-dev" className="hg-select" {...register("assignedDeviceId")}>
              <option value="">Unassigned</option>
              {devices.map((d) => (
                <option key={d.deviceId} value={d.deviceId}>{d.serialNumber} ({d.deviceId})</option>
              ))}
            </select>
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem", marginTop: "0.25rem" }}>
            <button type="button" className="hg-btn hg-btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" className="hg-btn hg-btn-primary">
              <CheckCircleIcon size={19} animate="hover" motion="playful-elastic" sound />
              <span>Save Worker</span>
            </button>
          </div>
        </form>
      </ModalDialog>
    </AppShell>
  );
}
