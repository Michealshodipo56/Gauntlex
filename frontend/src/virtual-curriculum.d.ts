declare module "virtual:curriculum-manifest" {
  import type { CurriculumSubject } from "./lib/curriculum";
  const manifest: CurriculumSubject[];
  export default manifest;
}
