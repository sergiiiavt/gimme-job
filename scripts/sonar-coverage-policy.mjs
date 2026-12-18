// Reads the Sonar coverage exclusions so tests can ask whether a file follows the
// repository coverage policy without pinning the wording of sonar-project.properties.
import { readFileSync } from "node:fs";

function globToRegExp(glob) {
  let pattern = "";
  for (let index = 0; index < glob.length; index += 1) {
    const char = glob[index];
    if (char === "*" && glob[index + 1] === "*") {
      if (glob[index + 2] === "/") {
        pattern += "(?:.*/)?";
        index += 2;
      } else {
        pattern += ".*";
        index += 1;
      }
    } else if (char === "*") {
      pattern += "[^/]*";
    } else {
      pattern += char.replace(/[.+^${}()|[\]\\?]/g, String.raw`\$&`);
    }
  }
  return new RegExp(`^${pattern}$`);
}

export function sonarProperty(name, propertiesFile = new URL("../sonar-project.properties", import.meta.url)) {
  const properties = readFileSync(propertiesFile, "utf8");
  const line = properties.split(/\r?\n/).find((entry) => entry.startsWith(`${name}=`));
  return line ? line.slice(name.length + 1) : undefined;
}

export function isCoverageExcluded(path, exclusions = sonarProperty("sonar.coverage.exclusions") ?? "") {
  return exclusions.split(",").filter(Boolean).some((glob) => globToRegExp(glob.trim()).test(path));
}
