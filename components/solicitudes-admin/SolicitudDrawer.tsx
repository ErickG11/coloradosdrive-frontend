"use client";
import type { ReactNode } from "react";
import { SidePanel } from "@/components/ui/SidePanel";
export function SolicitudDrawer({
  title,
  avatar,
  header,
  children,
  footer,
  onClose,
}: {
  title: string;
  avatar: ReactNode;
  header: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  onClose: () => void;
}) {
  return (
    <SidePanel
      id="solicitud-panel"
      title={title}
      avatar={avatar}
      header={header}
      footer={footer}
      // Sin relleno superior: las pestañas fijas del detalle deben pegarse al borde del cuerpo.
      bodyClassName="pt-0"
      onClose={onClose}
    >
      {children}
    </SidePanel>
  );
}
