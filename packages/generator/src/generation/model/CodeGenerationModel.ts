import { Name } from "./global/Name.js";
import { Components } from "./components/Components.js";
import { Paths } from "./paths/Paths.js";
import { Tag } from "./tags/Tag.js";
import { OpenAPIV3 } from "openapi-types";
import { dateTimeInputSchemaNames } from "../dateTime/dateTimeInputSchemaNames.js";

export interface TypeCompilationOptions {
  optionalHeaders?: string[];
  rootNamespace: string;
}

export interface CodeGenerationModelOptions {
  /**
   * Emit operations marked with `x-experimental: true`. They are left out by
   * default.
   */
  includeExperimental?: boolean;
}

export class CodeGenerationModel {
  public readonly rootNamespace: Name;
  public readonly paths: Paths;
  public readonly components: Components;
  public readonly tags: Tag[];
  public readonly doc: OpenAPIV3.Document;
  public readonly includeExperimental: boolean;

  /**
   * Component schemas that need a widened request variant, because they are
   * used in request position and contain a `format: date-time` string.
   */
  public readonly dateTimeInputSchemaNames: ReadonlySet<string>;

  private constructor(
    rootNamespace: string,
    doc: OpenAPIV3.Document,
    options: CodeGenerationModelOptions,
  ) {
    this.rootNamespace = new Name(rootNamespace);
    this.doc = doc;
    this.includeExperimental = options.includeExperimental ?? false;
    this.dateTimeInputSchemaNames = dateTimeInputSchemaNames(doc);
    this.components = new Components(this);
    this.tags = this.doc.tags?.map((doc) => Tag.fromDoc(doc)) ?? [];
    this.paths = new Paths(this, this.doc.paths);
  }

  public static fromDoc(
    rootNamespace: string,
    doc: OpenAPIV3.Document,
    options: CodeGenerationModelOptions = {},
  ): CodeGenerationModel {
    return new CodeGenerationModel(rootNamespace, doc, options);
  }

  public async compileTypes(opts: TypeCompilationOptions): Promise<string> {
    const t = {
      ns: this.rootNamespace.tsType,
      components: await this.components.compileTypes(opts),
      operationTypes: await this.paths.compileOperationTypes(),
      paths: await this.paths.compileTypes(opts),
    };

    return `\
      import * as descriptors from "./descriptors.js";
      import { 
        InferredRequestData, 
        InferredResponseData, 
        HttpStatus 
      } from "@mittwald/api-client-commons";

      export declare namespace ${t.ns} {
        ${t.operationTypes}
        ${t.components}
        ${t.paths}
      }
    `;
  }
}
