import { authorize } from "@pochimail/actions/policies/authorize";
import { authorizeContract } from "@pochimail/actions/testing/policy-contract";
import { EMAIL_TYPES } from "@pochimail/classification/model/email-type";

authorizeContract(authorize, { categories: EMAIL_TYPES, protectedCategories: ["personal"] });
