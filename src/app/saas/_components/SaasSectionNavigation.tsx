import { StyledLink } from "@/components/ui/styled-link";
import { canManageBlog, type CurrentUser } from "@/lib/auth/userAuth";
import { BLOG_MANAGEMENT_PATH } from "@/lib/blog/management-paths";
import { SAAS_CHECKLISTS_PATH, SAAS_TODO_PATH } from "@/lib/saas/paths";
import { cn } from "@/lib/utils";

const sections = [
  { id: "blog", href: BLOG_MANAGEMENT_PATH, label: "博客管理" },
  { id: "checklists", href: SAAS_CHECKLISTS_PATH, label: "清单管理" },
  { id: "todo", href: SAAS_TODO_PATH, label: "待办" },
] as const;

export function SaasSectionNavigation({
  section,
  role,
  className,
}: {
  section: (typeof sections)[number]["id"];
  role: CurrentUser["role"];
  className?: string;
}) {
  return (
    <nav
      aria-label="后台导航"
      className={cn("flex flex-wrap items-center gap-panel-gap-default p-0", className)}
    >
      {sections
        .filter(({ id }) => id !== "blog" || canManageBlog(role))
        .map(({ id, href, label }) => (
          <StyledLink
            key={id}
            href={href}
            variant={section === id ? "primary" : "default"}
            aria-current={section === id ? "page" : undefined}
          >
            {label}
          </StyledLink>
        ))}
    </nav>
  );
}
