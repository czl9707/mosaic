import { z } from "zod";
import { multiImage } from "mosaic/tool-registry";

export const controls = z.object({
  gallery: multiImage({ max: 1 }, {
    default: ["data:image/png;base64,iVBORw0KGgo=", "data:image/png;base64,AAAA"],
    label: "Gallery",
    section: "Image",
  }),
  logo: multiImage(undefined, {
    default: ["not-a-data-url"],
    label: "Logo",
    section: "Image",
  }),
});

export default function render(args: any): void {
  void args.values.gallery;
  void args.values.logo;
}
