import {
  renderChecklistListPage,
  type ChecklistPageProps,
} from "@/app/checklists/_components/ChecklistListPage";

export default function ChecklistsPage(props: ChecklistPageProps) {
  return renderChecklistListPage({ ...props, listPath: "/checklists" });
}
