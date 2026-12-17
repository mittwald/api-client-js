import { Operation } from "./operation/Operation.js";
import { Name } from "../global/Name.js";
import { asyncStringJoin } from "../../asyncStringJoin.js";
import { Paths } from "./Paths.js";
import { TypeCompilationOptions } from "../CodeGenerationModel.js";
import { OpenAPIV3 } from "openapi-types";
import { operationKeys } from "./operationKeys.js";
import { isExperimental } from "../../experimental.js";

export class Path {
  public readonly paths: Paths;
  public readonly name: Name;
  public readonly operations: Operation[];

  private constructor(
    paths: Paths,
    name: Name,
    operationsDoc: OpenAPIV3.PathItemObject,
  ) {
    this.paths = paths;
    this.name = name;
    this.operations = operationKeys
      .map((method) => {
        const operationDoc = (
          operationsDoc as Record<string, OpenAPIV3.OperationObject | undefined>
        )[method];
        if (
          operationDoc &&
          (paths.model.includeExperimental || !isExperimental(operationDoc))
        ) {
          return Operation.fromDoc(this, method, operationDoc);
        }
      })
      .filter((o): o is Operation => !!o);
  }
  public static fromDoc(
    paths: Paths,
    name: Name,
    operationsDoc: OpenAPIV3.PathItemObject,
  ) {
    return new Path(paths, name, operationsDoc);
  }

  public async compileTypes(options: TypeCompilationOptions): Promise<string> {
    const t = {
      ns: this.name.tsType,
      types: await asyncStringJoin(this.operations, (operation) =>
        operation.compileTypes(options),
      ),
    };

    return `\
      namespace ${t.ns} {
        ${t.types}
      }    
    `;
  }
}
