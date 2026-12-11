"use client";

import type { ReactNode } from "react";
import { AdminToastProvider } from "./AdminToastProvider";

const AdminShell = ({ children }: { children: ReactNode }) => (
  <AdminToastProvider>{children}</AdminToastProvider>
);

export default AdminShell;