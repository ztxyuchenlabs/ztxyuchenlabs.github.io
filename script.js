(() => {
    const root = document.documentElement;
    const theme = document.getElementById("theme");
    const menu = document.getElementById("menu");
    const links = document.getElementById("links");
    const nav = [...document.querySelectorAll(".nav-link")];

    function setTheme(value) {
        root.dataset.theme = value;
        try { localStorage.setItem("theme", value); } catch (error) {}
        theme.innerHTML = (value === "dark" ? "☼" : "◐") + " <small>Theme</small>";
        theme.setAttribute("aria-label", value === "dark" ? "Switch to light mode" : "Switch to dark mode");
    }

    setTheme(root.dataset.theme || "light");
    theme.addEventListener("click", () => setTheme(root.dataset.theme === "dark" ? "light" : "dark"));
    menu.addEventListener("click", () => {
        const open = links.classList.toggle("open");
        menu.setAttribute("aria-expanded", String(open));
    });
    nav.forEach(link => link.addEventListener("click", () => {
        links.classList.remove("open");
        menu.setAttribute("aria-expanded", "false");
    }));

    const watch = new IntersectionObserver(entries => entries.forEach(entry => {
        if (entry.isIntersecting) {
            nav.forEach(link => link.classList.toggle("active", link.dataset.target === entry.target.id));
        }
    }), { rootMargin: "-35% 0px -55% 0px" });
    document.querySelectorAll(".section-watch").forEach(section => watch.observe(section));

    const reveal = new IntersectionObserver(entries => entries.forEach(entry => {
        if (entry.isIntersecting) {
            entry.target.classList.add("visible");
            reveal.unobserve(entry.target);
        }
    }), { threshold: 0.12 });
    document.querySelectorAll(".reveal").forEach(element => reveal.observe(element));

    document.getElementById("year").textContent = new Date().getFullYear();

    // Build project cards from the public projects.json file.
    const projectList = document.getElementById("project-list");

    function makeElement(tag, className, text) {
        const element = document.createElement(tag);
        if (className) element.className = className;
        if (text !== undefined) element.textContent = text;
        return element;
    }

    function safeExternalUrl(value) {
        if (typeof value !== "string" || !value.trim()) return null;
        const candidate = /^https?:\/\//i.test(value) ? value : "https://" + value;
        try {
            const url = new URL(candidate);
            return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
        } catch (error) {
            return null;
        }
    }

    function addTechnologyGroup(card, label, values) {
        if (!Array.isArray(values) || !values.length) return;
        const group = makeElement("div", "tech-group");
        group.append(makeElement("span", "tech-label", label));
        const tags = makeElement("div", "tags");
        values.forEach(value => {
            if (typeof value === "string" && value.trim()) tags.append(makeElement("span", "", value));
        });
        group.append(tags);
        card.append(group);
    }

    function createProjectCard(project, index) {
        const card = makeElement("article", "project project-card-link reveal");
        const projectSlug = String(project.title || "project").toLowerCase().trim()
            .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "project";
        const projectUrl = "./project.html?id=" + encodeURIComponent(project.id ?? projectSlug);
        card.tabIndex = 0;
        card.setAttribute("role", "link");
        card.setAttribute("aria-label", "View " + (project.title || "project") + " project details");
        card.addEventListener("click", event => {
            if (event.target.closest("a")) return;
            window.location.href = projectUrl;
        });
        card.addEventListener("keydown", event => {
            if ((event.key === "Enter" || event.key === " ") && !event.target.closest("a")) {
                event.preventDefault();
                window.location.href = projectUrl;
            }
        });
        const visual = makeElement("div", "project-image");
        const picture = Array.isArray(project.pictures) ? project.pictures.find(url => safeExternalUrl(url)) : null;

        if (picture) {
            const image = document.createElement("img");
            image.src = safeExternalUrl(picture);
            image.alt = project.title ? project.title + " project preview" : "Project preview";
            image.loading = "lazy";
            image.decoding = "async";
            visual.append(image);
        } else {
            visual.classList.add("project-image-placeholder");
            visual.append(makeElement("span", "", String(index + 1).padStart(2, "0")));
        }

        const body = makeElement("div", "project-body");
        body.append(makeElement("p", "project-license", project.license || "PROJECT"));
        body.append(makeElement("h3", "", project.title || "Untitled project"));
        body.append(makeElement("p", "project-summary", project.summary || "Project details coming soon."));

        addTechnologyGroup(body, "FRONTEND", project.frontend);
        addTechnologyGroup(body, "BACKEND", project.backend);
        addTechnologyGroup(body, "DATABASE", project.database);

        const actions = makeElement("div", "project-actions");
        [
            ["githubLink", "GitHub ↗"],
            ["docsLink", "Documentation ↗"],
            ["youtubeLink", "YouTube ↗"]
        ].forEach(([key, label]) => {
            const href = safeExternalUrl(project[key]);
            if (!href) return;
            const link = makeElement("a", "", label);
            link.href = href;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            actions.append(link);
        });
        if (actions.childElementCount) body.append(actions);

        card.append(visual, body);
        return card;
    }

    const searchForm = document.getElementById("project-search");
    const searchInput = document.getElementById("project-search-input");
    const searchClear = document.getElementById("project-search-clear");
    const searchCount = document.getElementById("project-search-count");
    let allProjects = [];

    function renderProjects(projects) {
        projectList.replaceChildren();
        if (!projects.length) {
            projectList.append(makeElement("p", "project-status", allProjects.length
                ? "No projects match your search. Try another title or technology."
                : "Projects will be added here soon."));
        } else {
            projects.forEach((project, index) => projectList.append(createProjectCard(project, allProjects.indexOf(project))));
            projectList.querySelectorAll(".reveal").forEach(element => reveal.observe(element));
        }
        if (searchCount) {
            searchCount.textContent = allProjects.length
                ? (projects.length === allProjects.length ? allProjects.length + " projects" : projects.length + " of " + allProjects.length + " projects")
                : "";
        }
    }

    function searchProjects(query) {
        const term = query.trim().toLocaleLowerCase();
        if (!term) {
            renderProjects(allProjects);
            return;
        }
        const matches = allProjects.filter(project => {
            const searchableFields = [
                project.title,
                ...(Array.isArray(project.frontend) ? project.frontend : []),
                ...(Array.isArray(project.backend) ? project.backend : []),
                ...(Array.isArray(project.database) ? project.database : [])
            ];
            return searchableFields.some(value => typeof value === "string" && value.toLocaleLowerCase().includes(term));
        });
        renderProjects(matches);
    }

    if (searchForm) {
        searchForm.addEventListener("submit", event => {
            event.preventDefault();
            searchProjects(searchInput.value);
        });
    }
    if (searchInput) {
        searchInput.addEventListener("input", () => searchProjects(searchInput.value));
    }
    if (searchClear) {
        searchClear.addEventListener("click", () => {
            searchInput.value = "";
            searchProjects("");
            searchInput.focus();
        });
    }

    async function loadProjects() {
        try {
            const response = await fetch("./projects.json", { cache: "no-cache" });
            if (!response.ok) throw new Error("Could not load projects.json (" + response.status + ")");
            const data = await response.json();
            if (!data || !Array.isArray(data.projects)) throw new Error("projects.json must contain a projects array.");
            allProjects = data.projects;
            renderProjects(allProjects);
        } catch (error) {
            console.error("Project loading failed:", error);
            projectList.replaceChildren(makeElement("p", "project-status", "Projects couldn't be loaded. Please try again later."));
            if (searchCount) searchCount.textContent = "";
        } finally {
            projectList.setAttribute("aria-busy", "false");
        }
    }

    if (projectList) loadProjects();

    // Render a single shared project detail page from projects.json (?id=PROJECT_ID).
    const projectDetail = document.getElementById("project-detail-content");
    if (projectDetail) {
        const textNode = (tag, className, value) => {
            const node = document.createElement(tag);
            if (className) node.className = className;
            node.textContent = value == null ? "" : String(value);
            return node;
        };
        const safeList = value => Array.isArray(value) ? value.filter(item => typeof item === "string" && item.trim()) : [];
        const renderDetail = project => {
            projectDetail.replaceChildren();
            if (!project) {
                projectDetail.append(textNode("p", "project-detail-status", "Project not found. Return to the projects page and choose another project."));
                return;
            }
            const shell = textNode("div", "project-detail-shell", "");
            const back = textNode("a", "project-back", "← Back to all projects");
            back.href = "projects.html";
            shell.append(back);
            const header = textNode("header", "project-detail-header", "");
            header.append(textNode("p", "eyebrow", project.license || "PROJECT"));
            header.append(textNode("h1", "", project.title || "Untitled project"));
            header.append(textNode("p", "project-detail-summary", project.summary || "Project details coming soon."));
            shell.append(header);

            const pictures = safeList(project.pictures).map(safeExternalUrl).filter(Boolean);
            if (pictures.length) {
                const gallery = textNode("div", "project-detail-gallery", "");
                pictures.forEach((url, index) => {
                    const image = document.createElement("img");
                    image.src = url;
                    image.alt = (project.title || "Project") + " screenshot " + (index + 1);
                    image.loading = index === 0 ? "eager" : "lazy";
                    image.decoding = "async";
                    gallery.append(image);
                });
                shell.append(gallery);
            }

            const stack = textNode("section", "project-detail-section", "");
            stack.append(textNode("h2", "", "Technology stack"));
            const meta = textNode("div", "project-detail-meta", "");
            [["FRONTEND", project.frontend], ["BACKEND", project.backend], ["DATABASE", project.database]].forEach(([label, values]) => {
                const item = textNode("div", "", "");
                item.append(textNode("strong", "", label));
                item.append(textNode("span", "", safeList(values).join(", ") || "Not specified"));
                meta.append(item);
            });
            stack.append(meta);
            shell.append(stack);

            const linkItems = [["githubLink", "GitHub ↗"], ["docsLink", "Documentation ↗"], ["youtubeLink", "YouTube ↗"]];
            const validLinks = linkItems.map(([key, label]) => ({label, href: safeExternalUrl(project[key])})).filter(item => item.href);
            if (validLinks.length) {
                const section = textNode("section", "project-detail-section", "");
                section.append(textNode("h2", "", "Project links"));
                const actions = textNode("div", "project-detail-links", "");
                validLinks.forEach(item => {
                    const link = textNode("a", "", item.label);
                    link.href = item.href;
                    link.target = "_blank";
                    link.rel = "noopener noreferrer";
                    actions.append(link);
                });
                section.append(actions);
                shell.append(section);
            }
            projectDetail.append(shell);
        };

        (async () => {
            try {
                const response = await fetch("./projects.json", {cache: "no-cache"});
                if (!response.ok) throw new Error("Could not load projects.json (" + response.status + ")");
                const data = await response.json();
                if (!data || !Array.isArray(data.projects)) throw new Error("projects.json must contain a projects array.");
                const requestedId = new URLSearchParams(window.location.search).get("id");
                const selected = data.projects.find(project => String(project.id) === requestedId)
                    || data.projects.find(project => String(project.title || "").toLowerCase() === String(requestedId || "").toLowerCase());
                renderDetail(selected);
                if (selected) document.title = (selected.title || "Project") + " — ZtxYuchenLabs";
            } catch (error) {
                console.error("Project detail loading failed:", error);
                projectDetail.replaceChildren(textNode("p", "project-detail-status", "Project details couldn't be loaded. Please try again later."));
            }
        })();
    }

})();