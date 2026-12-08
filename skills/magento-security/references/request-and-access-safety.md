# Requests, access control and data handling

Load this when a review covers controllers, admin pages, web API routes, SQL, file access, outbound HTTP calls or secrets.

## CSRF and HTTP methods

- CSRF validation (form key) applies to controllers for every HTTP method except GET.
- A controller that accepts form posts implements `Magento\Framework\App\Action\HttpPostActionInterface`. Once a controller implements one of the `Http<Method>ActionInterface` interfaces, requests with other methods are rejected.
- `Magento\Framework\App\CsrfAwareActionInterface` lets a controller replace the CSRF check. Treat any implementation that simply skips validation (for example a webhook endpoint) as a finding unless it verifies the caller another way, such as a signature.
- Forms get the form key automatically from `lib/web/mage/common.js`; on the backend it comes from `Magento\Framework\Data\Form\FormKey`.

What to flag:
- A GET controller that changes data (saves, deletes, sends mail). GET is exempt from the CSRF check, so any link can trigger it.
- A form-handling controller with no `HttpPostActionInterface`.

## Admin access (ACL)

- Admin controllers live under `Controller\Adminhtml`, extend `Magento\Backend\App\Action`, and override the `ADMIN_RESOURCE` constant with their own resource, defined in `etc/acl.xml`.
- Admin UI components restrict access with `aclResource`. This matters because a component can be rendered directly through `mui/render`, bypassing the page controller.

What to flag:
- An admin controller that keeps the parent's resource (no `ADMIN_RESOURCE` override), so any admin user can reach it.
- An `ADMIN_RESOURCE` value or `aclResource` that is not defined in any `acl.xml` (the cross-file checks report this).
- A grid or form UI component that shows sensitive data with no `aclResource`.

## Web API access

- In `webapi.xml`, each route's `<resource ref="...">` sets who may call it: `anonymous` (anyone, including guests), `self` (the logged-in customer, for `/me` routes) or an ACL resource such as `Vendor_Module::manage`.
- For `self` routes, force the customer id from the session with `<data><parameter name="customerId" force="true">%customer_id%</parameter></data>`; never trust an id from the request body.
- Out of the box, Commerce blocks anonymous calls to a set of catalog, CMS and store read APIs (setting **Allow Anonymous Guest Access**, default No). Do not suggest turning it on to fix an integration; give the integration a token instead.

What to flag:
- `anonymous` on a route that reads or writes customer, order or admin data.
- A `self` route that reads a customer id or cart id from input without `force="true"`.
- `secure="true"` missing on a route that handles payment or credentials data, where HTTPS-only is intended.

## Input, SQL, files, outbound calls

Adobe's extension security guidance:
- Do not read PHP superglobals (`$_GET`, `$_POST`, `$_SERVER`, ...) directly. Use `Magento\Framework\HTTP\PhpEnvironment\Request` (the injected request object).
- Build SQL through the database adapter with prepared statements and bound values, inside a resource model. Never concatenate request values into SQL.
- Use the Filesystem API instead of native PHP file functions; for example `Magento\Framework\Filesystem\File\Read::readAll()` instead of `file_get_contents()`. Keep user-controlled names out of paths.
- Avoid `curl_*` functions; use `Magento\Framework\HTTP\Adapter\Curl`.
- Validate every value from an untrusted source, and never store sensitive data in clear text.

What to flag:
- `where("col = " . $value)`, `query("... $value ...")` and similar string-built SQL.
- File paths built from request input without a fixed base directory and a name allowlist.
- Outbound HTTP calls to URLs taken from input (SSRF), or without a timeout.
- `unserialize()` on data that can come from a request, cookie, cache or database row written by users. Use JSON via `Magento\Framework\Serialize\Serializer\Json`.

## Secrets

- `app/etc/env.php` holds system-specific and sensitive settings and must not be in source control. Sensitive values belong in environment variables or `bin/magento config:sensitive:set`.
- This MCP never reads or prints `env.php`, `auth.json`, `.env` or key files. Report only where a secret is (file and line), never its value.

## Sources (checked 2026-12-08)

- https://developer.adobe.com/commerce/php/development/security/cross-site-request-forgery/
- https://developer.adobe.com/commerce/php/development/security/authorization/
- https://developer.adobe.com/commerce/php/development/components/web-api/services
- https://developer.adobe.com/commerce/webapi/rest/use-rest/anonymous-api-security
- https://developer.adobe.com/commerce/php/best-practices/extensions/security
- https://experienceleague.adobe.com/en/docs/commerce-operations/configuration-guide/deployment/technical-details
