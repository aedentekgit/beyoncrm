import {
  Users, UserPlus, Building2, Handshake, Home, Briefcase, FolderKanban, Receipt, LifeBuoy, GraduationCap, TrendingUp,
  Package, Calendar, Phone, Mail, Star, ShoppingCart, Truck, Heart, Plus, Box, type LucideProps,
} from "lucide-react";

const MAP: Record<string, React.ComponentType<LucideProps>> = {
  Users, UserPlus, Building2, Handshake, Home, Briefcase, FolderKanban, Receipt, LifeBuoy, GraduationCap, TrendingUp,
  Package, Calendar, Phone, Mail, Star, ShoppingCart, Truck, Heart, Plus,
};

export function Icon({ name, ...p }: { name: string } & LucideProps) {
  const C = MAP[name] ?? Box;
  return <C strokeWidth={1.75} {...p} />;
}
