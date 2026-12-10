import { createInMemoryUnitOfWork } from "@pochimail/testing/in-memory-store";
import { repositoriesContract } from "@pochimail/testing/repositories-contract";
import { unitOfWorkContract } from "@pochimail/testing/unit-of-work-contract";

unitOfWorkContract(createInMemoryUnitOfWork);
repositoriesContract(createInMemoryUnitOfWork);
