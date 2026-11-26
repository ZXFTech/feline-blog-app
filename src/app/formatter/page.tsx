import Content from "@/components/Content";
import { hasRootRole } from "@/lib/auth/userAuth";
import { Formatter } from "./formatter";

export type PromptObj = {
  id: string;
  content: string;
  imgUrl: string;
  mark: string;
};

export default async function FormatterPage() {
  const auth = await hasRootRole();
  const saveAccess = auth.status === "success" ? null : auth;

  return (
    <Content>
      <Formatter saveAccess={saveAccess} />
    </Content>
  );
}
