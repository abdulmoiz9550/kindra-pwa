import { useQuery } from '@tanstack/react-query';
import type { Role, LevelConfig, PointsConfig } from '@kindra/shared';
import { api } from './api';

export interface PublicConfig {
  branding: { entityName: string; logoUrl: string | null; tagline: string; provisional: boolean; kindraLine: string };
  demoMode: boolean;
  simulatedLabel: string | null;
  sectors: { id: string; name: string; parish: string; polygon: [number, number][]; authorized: boolean; provisional: boolean }[];
  centers: { id: string; name: string; type: 'CDT' | 'CDF'; sectorId: string; location: { lat: number; lng: number } | null }[];
  demoRoles: { role: Role; alias: string }[];
  publicBaseUrl: string;
  complaintChannelUrl: string;
  wellbeingContacts?: string;
  levels: LevelConfig[];
  points: PointsConfig;
  sessionIdleMinutes?: number;
  whatsapp?: 'ok' | 'down' | 'not_configured';
  raices?: { values: Record<string, number>; dailyCaps: Record<string, number>; catalogApproved: boolean };
  incentives?: { status: 'pending' | 'approved'; reference: string | null; approvedAt: string | null; approvedBy: string | null };
  thresholds: { duplicateDistanceM: number; duplicateWindowDays: number; timeSkewMinutes: number; tripArrivalDeadlineHours: number; dailyReportLimit: number };
  hazardChecklist: { key: string; label: string; provisional: boolean }[];
  qualityChecklist: { key: string; label: string; provisional: boolean }[];
  labels: {
    useTypes: Record<string, string>;
    sizes: Record<string, string>;
    urgencies: Record<string, string>;
    subcategories: Record<string, string>;
    rejectionReasons: Record<string, string>;
    structureTypes: Record<string, string>;
    causes: Record<string, string>;
    roles: Record<string, string>;
  };
  provisionalFlags: Record<string, boolean>;
  /** Estado efectivo de las funciones activables del módulo (addendum). */
  features?: Record<string, boolean>;
}

export function usePublicConfig() {
  return useQuery({ queryKey: ['public', 'config'], queryFn: () => api.get<PublicConfig>('/public/config'), staleTime: 60_000 });
}

/** true si la función está encendida. Mientras carga la configuración, se trata como apagada. */
export function useFeature(key: string): boolean {
  const { data } = usePublicConfig();
  return !!data?.features?.[key];
}
