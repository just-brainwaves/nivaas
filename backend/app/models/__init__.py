"""Importing this package registers every table with the metadata."""

from app.models.assistant import AiConversation, AiMessage, AssistantAction, AssistantMessage
from app.models.contact import Contact, Requirement
from app.models.deal import Deal, Negotiation, Payment
from app.models.location import City, Locality, LocalityLink
from app.models.matching import PropertyMatch
from app.models.pipeline import Activity, FollowUp, Lead
from app.models.property import Property, PropertyCategory, PropertyHistory
from app.models.system import AuditLog, IdempotencyRecord, Notification, Setting
from app.models.user import Role, User
from app.models.visit import SiteVisit
from app.models.whatsapp import WaConversation, WaMessage, WaTemplate

__all__ = [
    "Activity", "AiConversation", "AiMessage", "AssistantAction", "AssistantMessage", "AuditLog", "City", "Contact",
    "Deal", "FollowUp", "IdempotencyRecord", "Lead", "Locality", "LocalityLink",
    "Negotiation", "Notification", "Payment", "Property", "PropertyCategory",
    "PropertyHistory", "PropertyMatch", "Requirement", "Role", "Setting", "SiteVisit",
    "User", "WaConversation", "WaMessage", "WaTemplate",
]
