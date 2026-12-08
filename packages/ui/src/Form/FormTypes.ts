import { type StandardSchemaV1 } from "./StandardSchemaV1";

export const FormContextName: unique symbol = Symbol("Form");
export const FieldContextName: unique symbol = Symbol("Field");

export interface ValidationIssue {
	path: string;
	message: string;
}

export interface FormContext {
	schema?: StandardSchemaV1;
	state: {
		/**
		 * Whether there is a file input in the form. If so, the form's enctype
		 * will be set to `multipart/form-data`
		 */
		hasFile: boolean;
		issues: ValidationIssue[];
		/**
		 * Whether the form is being submitted: from the submit until it has
		 * been handled (validated, posted and the page re-rendered)
		 */
		pending: boolean;
	};
	validate: () => void;
}

export interface FieldContext {
	name: string;
	schema?: StandardSchemaV1;
	state: {
		inputId: string;
		/** The ID of the Message component in this field, if any, for use with aria-describedby */
		messageId?: string;
		value?: any;
		issues: ValidationIssue[];
		valid: boolean;
		message: string;
	};
	validate: () => void;
}
