# Super Container and per-repository child Containers

- **Recorded:** 2026-12-30 (UTC)
- **Authority:** human owner (Jason Trindade), owner message of 2026-12-30:
  > "And you can create the container that houses it. We should probably support a super container now that I think about it. So you create the containers for each repo and they are part of the super container which is the product we ship."
- **Status:** **Owner-adopted direction for design and implementation planning.** The Container model in `lib/containers.js` does not implement a `super-container` type, a parent/child relation or membership yet. This record decides the target model; the schema, migration and implementation belong to the Container slices (G-201 / T-868 and the base-assembly slice) and must be planned and reviewed before code changes.
- **Related:** [2026-12-30-container-first-class.md](2026-12-30-container-first-class.md) (D-CONTAINER-01..12), [2026-12-30-container-role-matrix-adopted.md](2026-12-30-container-role-matrix-adopted.md), [target architecture](../audits/aios-target-architecture-core-app-split-2026-12-30.md), K-783.
- **Task:** P-22 / G-202 / T-869 (base platform assembly); schema/implementation also touches G-201 / T-868.

## Decision

| ID | Decision |
|---|---|
| D-SUPERCONTAINER-01 | **A Super Container is a first-class Container that represents the product we ship.** It is the product boundary: one Super Container per shipped product, with its own identity, name, revision, owner, status, policy and access record, using the same Container kernel object as every other Container (`aios_containers`, record type `aios.container/1`, extended with a `kind` / membership relation — exact schema naming settled in the schema review). |
| D-SUPERCONTAINER-02 | **Each repository gets its own Container, and those Containers are children/members of the product's Super Container.** The repository Container pins that repository's resources (repo root/remote/branch/commit, docs, artifacts, connections and other pinned resources as the resource model allows). The Super Container records them as its members; a child records its parent Super Container. |
| D-SUPERCONTAINER-03 | **The product is shipped as the Super Container, not as an individual repository Container.** A release/export of the Super Container is the assembled product: its member repository Containers, their pinned resources together with the Super Container's own product-level resources, manifests and policy. Shipping never silently merges unrelated Containers and never upgrades a child repository pin without an explicit release action. |
| D-SUPERCONTAINER-04 | **Containment is recorded, not implicitly granting access.** Being a member of a Super Container does not by itself grant a session, Agent or Worker access to sibling repositories or to every resource in the product. Access is still decided by the role/access policy on the Container actually being used; delegation names the Containers/resources it targets. A Super Container aggregates status and product-level policy; it is not a blanket authorization. |
| D-SUPERCONTAINER-05 | **Ownership and management:** the human product owner (or an explicitly delegated manager) owns the Super Container; a human owner/manager of a repository Container can manage that repository Container within the Super Container's product policy. Machines (Host, Agent, Worker) never own or manage either level. A Worker dispatched into a repository Container gets task-scoped authority only for that Container (and named targets), not standing access to the Super Container's other members. |
| D-SUPERCONTAINER-06 | **Kernel and Shell Containers are platform Containers owned by Super Admin** (D-CONTAINER-11). They remain first-class Containers; a platform Super Container may house the Kernel/Shell platform Containers, but platform ownership and policy stay with Super Admin and are not transferred to a product's Super Container. |
| D-SUPERCONTAINER-07 | **Existing Containers keep working.** A Container record without a `kind`/parent is treated as a standalone (ordinary) Container; migration must not invent parent relationships, must not change existing owners/access, and must preserve pinned resources and attachments. |

## Workflow this enables

1. **Create the product Super Container** and pin its product-level resources (for example product docs, shared connections, release manifest) as the resource model allows.
2. **Create one child Container per repository** (or attach an existing repository Container as a member) and pin that repository's resources into it.
3. **Deploy reusable Workers into the repository Container** (Host Container → pin resources → deploy Worker → execute), with a task-scoped delegation that names the target Container/resources.
4. **Work happens in the repository Container**, under the six-role matrix and the Container guard.
5. **Ship the product** as a release/export of the Super Container: the member Containers and their pinned resources at recorded revisions plus the product-level resources and manifest.
6. **Track and update per repository:** a new upstream commit on a watched repository becomes a task on that repository Container; adopting it is an explicit pin/release change on that child, reviewed before the Super Container's release records it.

## Gap against the current checkout

| Area | Current state (`0affd53` baseline) | Required |
|---|---|---|
| Record type | `aios.container/1` has `id, name, revision, owner, status, mode, key, resources, policy, access, attachments`; no `kind`, no parent, no members, no product/release fields. | Add a Container kind (including `super-container` and a repository child form), parent/member relation, and product/release metadata; keep standalone Containers valid. |
| Membership | None. | Super Container lists member Containers; each child records its parent; membership changes are authorized and recorded. |
| Access | `use`/`manage` grants only; no View/Owner; no machine identities/delegations. | Six-role access on both levels; containment grants nothing implicitly; Workers scoped to their target Container. |
| Resources | Container resources `{repo, docs, artifacts, connections[]}` and pins. | Repository Container pins repo resources; Super Container pins product-level resources; release records child revisions. |
| Shipping | No release/export concept. | Super Container release/export over member Containers and pinned resources. |
| Kernel/Shell | Not implemented as Containers. | Platform Containers owned by Super Admin; not owned by product Super Containers. |
| UI | Containers app lists flat Container records. | Super Container view with member repository Containers, product resources, release state and per-repo Worker deployment. |

## Non-goals of this record

- No code, schema file, route, UI or profile change is made by this record.
- It does not fix exact field names, release artifact format, or whether a repository Container can be a member of more than one Super Container. Those are schema/plan decisions to settle with the `aios.container/1` schema and migration; the default assumption to review is **one parent Super Container per Container**, with membership changes audited.
- It does not reopen the six-role matrix or the T-866 review; those remain as recorded.

## Next step

Add the Super Container schema/migration and repository-child Container model to the T-868/Base-assembly plan, with tests for: standalone Container unchanged; create Super Container + child repo Containers; reject orphan/cyclic membership; containment grants no implicit access; Worker scoped to one child; Super-Admin-owned Kernel/Shell not owned by a product Super Container.
