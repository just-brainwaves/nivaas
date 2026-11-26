"""Permission catalogue and the default role blueprints.

Roles live in the database so the owner can reshape them later. These
blueprints only seed a fresh installation.
"""

PERMISSIONS: dict[str, str] = {
    "properties.view": "View property inventory",
    "properties.edit": "Add and edit properties",
    "properties.floor_price": "See minimum negotiation price",
    "contacts.view_all": "See every buyer, seller and partner",
    "contacts.edit": "Add and edit contacts",
    "leads.assign": "Assign and reassign leads",
    "deals.edit": "Create and update deals",
    "finance.view": "View brokerage and payments",
    "finance.edit": "Record brokerage payments",
    "team.view": "View team performance",
    "team.manage": "Add, edit and deactivate employees",
    "reports.view": "Open business analytics",
    "settings.manage": "Configure localities, categories and matching",
    "whatsapp.use": "Use the shared WhatsApp inbox",
    "assistant.use": "Talk to the AI business assistant",
    "audit.view": "Read the audit trail",
}

ALL = list(PERMISSIONS)

DEFAULT_ROLES: dict[str, dict] = {
    "owner": {
        "name": "Owner",
        "description": "Full control over the business",
        "permissions": ALL,
    },
    "manager": {
        "name": "Manager",
        "description": "Runs a sales team and its pipeline",
        "permissions": [
            "properties.view", "properties.edit", "contacts.edit", "leads.assign",
            "deals.edit", "team.view", "reports.view", "whatsapp.use",
        ],
    },
    "sales": {
        "name": "Sales Executive",
        "description": "Works assigned customers end to end",
        "permissions": ["properties.view", "properties.edit", "contacts.edit", "deals.edit", "whatsapp.use"],
    },
    "accounts": {
        "name": "Accounts",
        "description": "Tracks brokerage, payouts and incentives",
        "permissions": ["properties.view", "contacts.view_all", "finance.view", "finance.edit", "reports.view", "team.view"],
    },
}
