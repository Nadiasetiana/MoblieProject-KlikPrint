import { Ionicons } from "@expo/vector-icons";

// Interface untuk data layanan
export interface komputer {
  readonly id: string;
  name: string;
}

// Satu-satunya sumber data layanan cetak
export const baru: komputer[] = [
  {
    id: "1",
    name: "komputer",
    
  },
  {
    id: "2",
    name: "monitor",
  },
  {
    id: "3",
    name: "mouse",

  },
];
