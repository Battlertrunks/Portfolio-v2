import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import AdminView from "@/features/admin/AdminView.vue";
import { projects } from "@/features/projects/projects.data";
import type { Project, ProjectMedia } from "@/types";

const portfolio = projects[0]!;

enableAutoUnmount(afterEach);

beforeAll(() => {
  // jsdom does not implement the native dialog lifecycle.
  HTMLDialogElement.prototype.showModal ??= function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function () {
    this.open = false;
  };
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

interface StubProjectsOptions {
  /**
   * Resolves media for a created project. The multipart draft cannot round-trip
   * File objects through JSON, so the media is reconstructed from the URLs the
   * dialog created with URL.createObjectURL instead.
   */
  createMedia?: () => readonly ProjectMedia[];
}

/** Stubs the projects API with an in-memory list seeded from `initial`. */
function stubProjectsApi(initial: Project[], options: StubProjectsOptions = {}): void {
  const store = initial.map((project) => ({ ...project }));
  let nextId = 100;

  vi.stubGlobal(
    "fetch",
    vi.fn(async (_input: unknown, init?: RequestInit) => {
      if (init?.method === "POST") {
        const draft = JSON.parse(String(init.body));
        const created: Project = {
          id: nextId++,
          title: draft.title,
          timeline: draft.timeline,
          status: draft.status,
          tags: draft.tags,
          description: draft.description,
          media: options.createMedia ? options.createMedia() : (draft.media ?? []),
        };
        store.push(created);
        return jsonResponse(created, 201);
      }

      if (init?.method === "PUT") {
        const updated = JSON.parse(String(init.body));
        const index = store.findIndex((project) => project.id === updated.id);
        if (index >= 0) store[index] = updated;
        return jsonResponse(updated, 200);
      }

      return jsonResponse(
        store.map((project) => ({ ...project })),
        200,
      );
    }),
  );
}

async function mountAdminView(options?: StubProjectsOptions, attachTo?: Element | null) {
  stubProjectsApi(projects as Project[], options);
  const wrapper = mount(AdminView, { attachTo: attachTo ?? undefined });
  await vi.waitFor(() => {
    wrapper.get('ul[aria-label="Active projects"]');
  });
  return wrapper;
}

describe("AdminView", () => {
  it("shows the project list with compact details and project controls", async () => {
    const wrapper = await mountAdminView();
    const list = wrapper.get('ul[aria-label="Active projects"]');
    const rows = list.findAll("h2 button");

    expect(rows.map((row) => row.text())).toEqual(projects.map((project) => project.title));
    expect(wrapper.get('button[aria-label="Edit Portfolio V2"]').text()).toBe("Edit");
    expect(wrapper.get('button[aria-label="Archive Portfolio V2"]').text()).toBe("Archive");
    expect(wrapper.get('button[aria-label="Delete Portfolio V2"]').text()).toBe("Delete");
    expect(wrapper.get('button[aria-haspopup="dialog"]:not([aria-label])').text()).toContain(
      "Add project",
    );

    const disclosure = list.get("h2 button");
    const details = wrapper.get<HTMLElement>(`#${disclosure.attributes("aria-controls")}`);
    expect(disclosure.attributes("aria-expanded")).toBe("false");
    expect(details.element.style.display).toBe("none");

    await disclosure.trigger("click");

    expect(disclosure.attributes("aria-expanded")).toBe("true");
    expect(details.element.style.display).toBe("");
    expect(details.text()).toContain(portfolio.description);
    expect(details.text()).toContain("Vue 3");
    expect(details.text()).toContain("4 attachments");
  });

  it("validates and saves a project with its timeline, status, tags, and description", async () => {
    const wrapper = await mountAdminView();
    await wrapper.get('button[aria-haspopup="dialog"]:not([aria-label])').trigger("click");

    const dialog = wrapper.get<HTMLDialogElement>("dialog");
    const form = dialog.get<HTMLFormElement>("form");
    expect(dialog.element.open).toBe(true);
    expect(dialog.get("h2").text()).toBe("Add project");
    expect(form.element.checkValidity()).toBe(false);

    await dialog.get("#project-title").setValue("  Service dashboard  ");
    await dialog.get("#project-timeline").setValue("May 2025 – Present");
    await dialog.get("#project-status").setValue("Shipped");
    await dialog.get("#project-tags").setValue(" Vue, Spring, Vue, , SQL ");
    await dialog.get("#project-description").setValue("Shows recent service health.");
    expect(form.element.checkValidity()).toBe(true);

    await form.trigger("submit");

    await vi.waitFor(() => {
      expect(wrapper.get('[role="status"]').text()).toBe("Service dashboard added.");
    });
    expect(wrapper.find("dialog").exists()).toBe(false);
    const row = wrapper.get('ul[aria-label="Active projects"] > li:last-child');
    expect(row.text()).toContain("May 2025 – Present");
    expect(row.text()).toContain("Shipped");

    await row.get("h2 button").trigger("click");
    expect(row.text()).toContain("Shows recent service health.");
    expect(row.findAll('[aria-label="Tags"] li').map((tag) => tag.text())).toEqual([
      "Vue",
      "Spring",
      "SQL",
    ]);
  });

  it("prefills existing project fields and only applies edits when saved", async () => {
    const wrapper = await mountAdminView();
    await wrapper.get('button[aria-label="Edit Portfolio V2"]').trigger("click");
    expect(wrapper.get("dialog h2").text()).toBe("Edit project");
    expect(wrapper.get<HTMLInputElement>("#project-title").element.value).toBe(portfolio.title);
    expect(wrapper.get<HTMLTextAreaElement>("#project-description").element.value).toBe(
      portfolio.description,
    );
    expect(wrapper.get<HTMLInputElement>("#project-tags").element.value).toBe(
      portfolio.tags.join(", "),
    );
    expect(wrapper.get<HTMLSelectElement>("#project-status").element.value).toBe(portfolio.status);
    const image = portfolio.media?.find((item) => item.type === "image");
    expect(wrapper.get("dialog img").attributes("src")).toBe(image?.src);
    expect(wrapper.get("dialog img").attributes("alt")).toBe(image?.alt);

    await wrapper.get("#project-title").setValue("Discarded title");
    await wrapper.get("dialog").trigger("cancel");
    expect(wrapper.find("dialog").exists()).toBe(false);
    expect(wrapper.find('button[aria-label="Edit Portfolio V2"]').exists()).toBe(true);

    await wrapper.get('button[aria-label="Edit Portfolio V2"]').trigger("click");
    await wrapper.get("#project-title").setValue("Portfolio refresh");
    await wrapper.get("dialog form").trigger("submit");

    await vi.waitFor(() => {
      expect(wrapper.get('[role="status"]').text()).toBe("Portfolio refresh updated.");
    });
    expect(wrapper.find('button[aria-label="Edit Portfolio refresh"]').exists()).toBe(true);
    expect(wrapper.get('ul[aria-label="Active projects"]').findAll("h2")).toHaveLength(
      projects.length,
    );
  });

  it("previews and retains local image and video files and can remove an attachment", async () => {
    const createObjectURL = vi.fn((file: File) => `blob:${file.name}`);
    const revokeObjectURL = vi.fn();
    vi.stubGlobal(
      "URL",
      class extends URL {
        static createObjectURL = createObjectURL;
        static revokeObjectURL = revokeObjectURL;
      },
    );
    const wrapper = await mountAdminView(
      {
        createMedia: () =>
          createObjectURL.mock.calls.map(([file]) =>
            (file as File).type.split("/")[0] === "image"
              ? { type: "image", src: `blob:${(file as File).name}`, alt: "" }
              : { type: "video", src: `blob:${(file as File).name}`, label: (file as File).name },
          ) as readonly ProjectMedia[],
      },
      document.body,
    );

    await wrapper.get('button[aria-haspopup="dialog"]:not([aria-label])').trigger("click");

    const fileInput = wrapper.get<HTMLInputElement>("#project-media");
    expect(fileInput.attributes("accept")).toBe("image/*,video/*");
    expect(fileInput.element.multiple).toBe(true);
    Object.defineProperty(fileInput.element, "files", {
      value: [
        new File(["image"], "screen.png", { type: "image/png" }),
        new File(["text"], "notes.txt", { type: "text/plain" }),
      ],
    });
    await fileInput.trigger("change");

    expect(wrapper.get('[role="alert"]').text()).toBe("Choose image or video files.");
    expect(wrapper.get("dialog img").attributes("src")).toBe("blob:screen.png");
    await wrapper.get(".drop-zone-outline").trigger("drop", {
      dataTransfer: { files: [new File(["video"], "demo.mp4", { type: "video/mp4" })] },
    });

    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
    expect(wrapper.get("dialog video").attributes("src")).toBe("blob:demo.mp4");
    expect(wrapper.get("dialog video").attributes("aria-label")).toBe("demo.mp4");

    await wrapper.get("#project-title").setValue("Project with media");
    await wrapper.get("#project-description").setValue("A screenshot and video demo.");
    await wrapper.get("dialog form").trigger("submit");

    await vi.waitFor(() => {
      expect(wrapper.get('[role="status"]').text()).toBe("Project with media added.");
    });

    expect(revokeObjectURL).toHaveBeenCalledWith("blob:screen.png");
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:demo.mp4");

    await wrapper.get('button[aria-label="Edit Project with media"]').trigger("click");
    expect(wrapper.get("dialog img").attributes("src")).toBe("blob:screen.png");
    expect(wrapper.get("dialog video").attributes("src")).toBe("blob:demo.mp4");

    await wrapper.get('button[aria-label="Remove attachment 2"]').trigger("click");
    expect(document.activeElement?.textContent?.trim()).toBe("Select file");
    await wrapper.get("dialog form").trigger("submit");
    await vi.waitFor(() => {
      expect(wrapper.get('[role="status"]').text()).toBe("Project with media updated.");
    });

    await wrapper.get('button[aria-label="Edit Project with media"]').trigger("click");
    expect(wrapper.find("dialog video").exists()).toBe(false);
    expect(wrapper.get("dialog img").attributes("src")).toBe("blob:screen.png");
  });

  it("archives, restores, and deletes a project after confirmation", async () => {
    const wrapper = await mountAdminView(undefined, document.body);
    const activeFilter = wrapper.get('[role="group"] button:first-child');
    const archiveFilter = wrapper.get('[role="group"] button:last-child');

    await wrapper.get('button[aria-label="Archive Portfolio V2"]').trigger("click");
    expect(wrapper.find('button[aria-label="Edit Portfolio V2"]').exists()).toBe(false);
    expect(archiveFilter.text()).toContain("1");
    expect(document.activeElement).toBe(activeFilter.element);

    await archiveFilter.trigger("click");
    expect(archiveFilter.attributes("aria-pressed")).toBe("true");
    const archived = wrapper.get('ul[aria-label="Archived projects"]');
    await archived.get('button[aria-label="Restore Portfolio V2"]').trigger("click");
    expect(wrapper.text()).toContain("No archived projects.");
    expect(document.activeElement).toBe(archiveFilter.element);

    await activeFilter.trigger("click");
    await wrapper.get('button[aria-label="Delete Portfolio V2"]').trigger("click");
    expect(wrapper.text()).toContain("Delete “Portfolio V2”?");
    const cancel = wrapper.findAll("button").find((button) => button.text() === "Cancel");
    expect(cancel).toBeDefined();
    await cancel!.trigger("click");
    expect(wrapper.text()).not.toContain("Delete “Portfolio V2”?");
    expect(wrapper.find('button[aria-label="Edit Portfolio V2"]').exists()).toBe(true);

    await wrapper.get('button[aria-label="Delete Portfolio V2"]').trigger("click");
    const confirm = wrapper.findAll("button").find((button) => button.text() === "Delete project");
    expect(confirm).toBeDefined();
    await confirm!.trigger("click");
    expect(wrapper.find('button[aria-label="Edit Portfolio V2"]').exists()).toBe(false);
    expect(wrapper.get('[role="status"]').text()).toBe("Portfolio V2 deleted.");
    expect(document.activeElement).toBe(activeFilter.element);
  });
});
